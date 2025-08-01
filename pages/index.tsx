import { useState, useEffect } from 'react';
import io, { Socket } from 'socket.io-client';
import { Question } from '../data/questions';

interface GameState {
  gamePhase: 'waiting' | 'starting' | 'question' | 'results' | 'ended';
  playerName: string;
  playerCount: number;
  currentQuestion: Question | null;
  questionNumber: number;
  timeLeft: number;
  selectedAnswer: number | null;
  scores: { [playerName: string]: number };
  winner: string | null;
  playerAnswers: { playerId: string; answer: number; isCorrect: boolean }[];
}

export default function QuizGame() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [gameState, setGameState] = useState<GameState>({
    gamePhase: 'waiting',
    playerName: '',
    playerCount: 0,
    currentQuestion: null,
    questionNumber: 0,
    timeLeft: 10,
    selectedAnswer: null,
    scores: {},
    winner: null,
    playerAnswers: []
  });

  const [nameInput, setNameInput] = useState('');

  // Countdown timer effect
  useEffect(() => {
    let timer: NodeJS.Timeout;
    
    if (gameState.gamePhase === 'question' && gameState.timeLeft > 0) {
      timer = setInterval(() => {
        setGameState(prev => {
          if (prev.timeLeft <= 1) {
            return { ...prev, timeLeft: 0 };
          }
          return { ...prev, timeLeft: prev.timeLeft - 1 };
        });
      }, 1000);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [gameState.gamePhase, gameState.questionNumber]); // Reset when new question starts

  useEffect(() => {
    // Initialize socket connection
    const socketInitializer = async () => {
      await fetch('/api/socket');
      const newSocket = io();

      newSocket.on('connect', () => {
        console.log('Connected to server');
      });

      newSocket.on('waitingForPlayer', () => {
        setGameState(prev => ({ ...prev, gamePhase: 'waiting' }));
      });

      newSocket.on('playerJoined', (data: { playerId: string; playerCount: number }) => {
        console.log('Player joined:', data);
        setGameState(prev => ({ ...prev, playerCount: data.playerCount }));
      });

      newSocket.on('gameStart', () => {
        setGameState(prev => ({ ...prev, gamePhase: 'starting' }));
      });

      newSocket.on('newQuestion', (data: { question: Question; questionNumber: number; timeLeft: number }) => {
        setGameState(prev => ({
          ...prev,
          gamePhase: 'question',
          currentQuestion: data.question,
          questionNumber: data.questionNumber,
          timeLeft: data.timeLeft,
          selectedAnswer: null,
          playerAnswers: []
        }));
      });

      newSocket.on('playerAnswer', (data: { playerId: string; answer: number; isCorrect: boolean }) => {
        setGameState(prev => ({
          ...prev,
          playerAnswers: [...prev.playerAnswers, data]
        }));
      });

      newSocket.on('timeUp', () => {
        setGameState(prev => ({ ...prev, gamePhase: 'results', timeLeft: 0 }));
      });

      newSocket.on('gameEnd', (data: { winner: string; scores: { [playerName: string]: number } }) => {
        setGameState(prev => ({
          ...prev,
          gamePhase: 'ended',
          winner: data.winner,
          scores: data.scores
        }));
      });

      setSocket(newSocket);
    };

    socketInitializer();

    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, []);

  const joinGame = () => {
    if (nameInput.trim() && socket) {
      console.log('Joining game with name:', nameInput.trim());
      setGameState(prev => ({ ...prev, playerName: nameInput.trim() }));
      socket.emit('joinGame', nameInput.trim());
    }
  };

  const submitAnswer = (answerIndex: number) => {
    if (socket && gameState.selectedAnswer === null) {
      setGameState(prev => ({ ...prev, selectedAnswer: answerIndex }));
      socket.emit('submitAnswer', answerIndex);
    }
  };

  const resetGame = () => {
    setGameState({
      gamePhase: 'waiting',
      playerName: '',
      playerCount: 0,
      currentQuestion: null,
      questionNumber: 0,
      timeLeft: 10,
      selectedAnswer: null,
      scores: {},
      winner: null,
      playerAnswers: []
    });
    setNameInput('');
  };

  return (
    <div style={{ 
      minHeight: '100vh', 
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: 'Arial, sans-serif'
    }}>
      <div style={{
        background: 'white',
        borderRadius: '20px',
        padding: '40px',
        maxWidth: '600px',
        width: '90%',
        boxShadow: '0 20px 60px rgba(0,0,0,0.1)',
        textAlign: 'center'
      }}>
        {/* Waiting to join */}
        {gameState.gamePhase === 'waiting' && !gameState.playerName && (
          <div>
            <h1 style={{ color: '#333', marginBottom: '30px' }}>🧠 Quiz Challenge</h1>
            <p style={{ color: '#666', marginBottom: '30px' }}>Enter your name to join the quiz!</p>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Your name"
              style={{
                padding: '15px',
                fontSize: '16px',
                border: '2px solid #ddd',
                borderRadius: '10px',
                marginBottom: '20px',
                width: '200px'
              }}
              onKeyPress={(e) => e.key === 'Enter' && joinGame()}
            />
            <br />
            <button
              onClick={joinGame}
              disabled={!nameInput.trim()}
              style={{
                padding: '15px 30px',
                fontSize: '16px',
                background: nameInput.trim() ? '#667eea' : '#ccc',
                color: 'white',
                border: 'none',
                borderRadius: '10px',
                cursor: nameInput.trim() ? 'pointer' : 'not-allowed'
              }}
            >
              Join Game
            </button>
          </div>
        )}

        {/* Waiting for other player */}
        {gameState.gamePhase === 'waiting' && gameState.playerName && (
          <div>
            <h2 style={{ color: '#333' }}>Welcome, {gameState.playerName}! 👋</h2>
            <p style={{ color: '#666' }}>
              Players: {gameState.playerCount}/2
            </p>
            <p style={{ color: '#999' }}>Waiting for another player to join...</p>
            <div style={{ margin: '20px 0' }}>
              <div style={{
                width: '50px',
                height: '50px',
                border: '4px solid #f3f3f3',
                borderTop: '4px solid #667eea',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite',
                margin: '0 auto'
              }}></div>
            </div>
          </div>
        )}

        {/* Game starting */}
        {gameState.gamePhase === 'starting' && (
          <div>
            <h2 style={{ color: '#333' }}>🎮 Game Starting!</h2>
            <p style={{ color: '#666' }}>Get ready for 5 questions...</p>
            <p style={{ color: '#999' }}>Each question has 10 seconds</p>
          </div>
        )}

        {/* Question phase */}
        {gameState.gamePhase === 'question' && gameState.currentQuestion && (
          <div>
            <div style={{ marginBottom: '20px' }}>
              <h3 style={{ color: '#333' }}>
                Question {gameState.questionNumber}/5
              </h3>
              <div style={{
                width: '80px',
                height: '80px',
                background: gameState.timeLeft <= 3 ? '#ff6b6b' : '#667eea',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto',
                color: 'white',
                fontSize: '28px',
                fontWeight: 'bold',
                transition: 'all 0.3s ease',
                transform: gameState.timeLeft <= 3 ? 'scale(1.1)' : 'scale(1)',
                border: gameState.timeLeft <= 3 ? '3px solid #ff4757' : '3px solid transparent'
              }}>
                {gameState.timeLeft}
              </div>
              {gameState.timeLeft <= 3 && (
                <p style={{ color: '#ff6b6b', fontWeight: 'bold', marginTop: '10px' }}>
                  ⏰ Time running out!
                </p>
              )}
            </div>

            <h2 style={{ color: '#333', marginBottom: '30px' }}>
              {gameState.currentQuestion.question}
            </h2>

            <div style={{ display: 'grid', gap: '15px' }}>
              {gameState.currentQuestion.options.map((option, index) => (
                <button
                  key={index}
                  onClick={() => submitAnswer(index)}
                  disabled={gameState.selectedAnswer !== null || gameState.timeLeft === 0}
                  style={{
                    padding: '15px',
                    fontSize: '16px',
                    background: gameState.selectedAnswer === index ? '#667eea' : 
                               gameState.timeLeft === 0 ? '#ccc' : '#f8f9fa',
                    color: gameState.selectedAnswer === index ? 'white' : '#333',
                    border: '2px solid #ddd',
                    borderRadius: '10px',
                    cursor: gameState.selectedAnswer === null && gameState.timeLeft > 0 ? 'pointer' : 'not-allowed',
                    opacity: gameState.selectedAnswer !== null && gameState.selectedAnswer !== index ? 0.5 : 1,
                    transition: 'all 0.2s ease'
                  }}
                >
                  {String.fromCharCode(65 + index)}. {option}
                </button>
              ))}
            </div>

            {gameState.selectedAnswer !== null && (
              <p style={{ color: '#666', marginTop: '20px' }}>
                ✅ Answer submitted! Waiting for other player...
              </p>
            )}

            {gameState.timeLeft === 0 && gameState.selectedAnswer === null && (
              <p style={{ color: '#ff6b6b', marginTop: '20px', fontWeight: 'bold' }}>
                ⏰ Time's up! No answer submitted.
              </p>
            )}
          </div>
        )}

        {/* Results phase */}
        {gameState.gamePhase === 'results' && (
          <div>
            <h2 style={{ color: '#333' }}>📊 Results</h2>
            {gameState.playerAnswers.map((result, index) => (
              <div key={index} style={{
                padding: '15px',
                margin: '10px 0',
                background: result.isCorrect ? '#d4edda' : '#f8d7da',
                borderRadius: '10px',
                color: result.isCorrect ? '#155724' : '#721c24',
                border: result.isCorrect ? '2px solid #c3e6cb' : '2px solid #f5c6cb'
              }}>
                <strong>{result.playerId}:</strong> {result.isCorrect ? '✅ Correct!' : '❌ Wrong'}
              </div>
            ))}
            <p style={{ color: '#666', marginTop: '20px' }}>Next question coming up...</p>
          </div>
        )}

        {/* Game ended */}
        {gameState.gamePhase === 'ended' && (
          <div>
            <h2 style={{ color: '#333' }}>🏆 Game Over!</h2>
            <h3 style={{ color: '#667eea', marginBottom: '20px' }}>
              🎉 Winner: {gameState.winner}! 🎉
            </h3>
            
            <div style={{ marginBottom: '30px' }}>
              <h4 style={{ color: '#333' }}>Final Scores:</h4>
              {Object.entries(gameState.scores).map(([player, score]) => (
                <div key={player} style={{
                  padding: '15px',
                  margin: '8px 0',
                  background: player === gameState.winner ? '#fff3cd' : '#f8f9fa',
                  borderRadius: '10px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  border: player === gameState.winner ? '2px solid #ffd700' : '2px solid #ddd'
                }}>
                  <span style={{ fontWeight: 'bold' }}>
                    {player === gameState.winner ? '👑 ' : ''}{player}
                  </span>
                  <span style={{ 
                    background: player === gameState.winner ? '#ffd700' : '#667eea', 
                    color: player === gameState.winner ? '#333' : 'white', 
                    padding: '8px 12px', 
                    borderRadius: '20px',
                    fontWeight: 'bold'
                  }}>
                    {score}/5
                  </span>
                </div>
              ))}
            </div>

            <button
              onClick={resetGame}
              style={{
                padding: '15px 30px',
                fontSize: '16px',
                background: '#667eea',
                color: 'white',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
                transition: 'background 0.3s ease'
              }}
              onMouseOver={(e) => (e.target as HTMLButtonElement).style.background = '#5a67d8'}
              onMouseOut={(e) => (e.target as HTMLButtonElement).style.background = '#667eea'}
            >
              🔄 Play Again
            </button>
          </div>
        )}
      </div>

      <style jsx>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
} 