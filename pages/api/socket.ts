import { NextApiRequest, NextApiResponse } from 'next';
import { Server as ServerIO } from 'socket.io';
import { Server as NetServer } from 'http';
import { Socket } from 'net';
import { mockQuestions, Question } from '../../data/questions';

interface ServerToClientEvents {
  gameStart: () => void;
  newQuestion: (data: { question: Question; questionNumber: number; timeLeft: number }) => void;
  playerAnswer: (data: { playerId: string; answer: number; isCorrect: boolean }) => void;
  gameEnd: (data: { winner: string; scores: { [playerId: string]: number } }) => void;
  waitingForPlayer: () => void;
  playerJoined: (data: { playerId: string; playerCount: number }) => void;
  timeUp: () => void;
}

interface ClientToServerEvents {
  joinGame: (playerName: string) => void;
  submitAnswer: (answer: number) => void;
}

interface GameState {
  players: { [socketId: string]: { name: string; score: number } };
  currentQuestionIndex: number;
  gameInProgress: boolean;
  questionTimer: NodeJS.Timeout | null;
  answers: { [socketId: string]: number };
}

interface NextApiResponseServerIO extends NextApiResponse {
  socket: Socket & {
    server: NetServer & {
      io: ServerIO<ClientToServerEvents, ServerToClientEvents>;
    };
  };
}

let gameState: GameState = {
  players: {},
  currentQuestionIndex: 0,
  gameInProgress: false,
  questionTimer: null,
  answers: {}
};

export default function handler(req: NextApiRequest, res: NextApiResponseServerIO) {
  if (res.socket.server.io) {
    console.log('Socket is already running');
  } else {
    console.log('Socket is initializing');
    const io = new ServerIO(res.socket.server);
    res.socket.server.io = io;

    io.on('connection', (socket) => {
      console.log('New client connected:', socket.id);

      socket.on('joinGame', (playerName: string) => {
        console.log(`Player ${playerName} (${socket.id}) joining game`);
        
        if (gameState.gameInProgress) {
          socket.emit('gameStart');
          return;
        }

        gameState.players[socket.id] = { name: playerName, score: 0 };
        const playerCount = Object.keys(gameState.players).length;
        
        console.log(`Player count: ${playerCount}`);
        
        io.emit('playerJoined', { playerId: playerName, playerCount });

        if (playerCount === 2) {
          console.log('Starting game with 2 players');
          startGame(io);
        } else {
          socket.emit('waitingForPlayer');
        }
      });

      socket.on('submitAnswer', (answer: number) => {
        console.log(`Player ${socket.id} submitted answer: ${answer}`);
        if (!gameState.gameInProgress) return;
        
        gameState.answers[socket.id] = answer;
        const playerIds = Object.keys(gameState.players);
        const answeredCount = Object.keys(gameState.answers).length;
        
        console.log(`Answers received: ${answeredCount}/${playerIds.length}`);
        
        if (answeredCount === playerIds.length) {
          processAnswers(io);
        }
      });

      socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
        delete gameState.players[socket.id];
        delete gameState.answers[socket.id];
        
        if (gameState.gameInProgress) {
          resetGame();
          io.emit('waitingForPlayer');
        }
      });
    });
  }

  res.end();
}

function startGame(io: ServerIO) {
  console.log('Game starting...');
  gameState.gameInProgress = true;
  gameState.currentQuestionIndex = 0;
  
  io.emit('gameStart');
  
  setTimeout(() => {
    sendNextQuestion(io);
  }, 2000);
}

function sendNextQuestion(io: ServerIO) {
  if (gameState.currentQuestionIndex >= mockQuestions.length) {
    endGame(io);
    return;
  }

  const currentQuestion = mockQuestions[gameState.currentQuestionIndex];
  gameState.answers = {};

  console.log(`Sending question ${gameState.currentQuestionIndex + 1}: ${currentQuestion.question}`);

  io.emit('newQuestion', {
    question: currentQuestion,
    questionNumber: gameState.currentQuestionIndex + 1,
    timeLeft: 10
  });

  gameState.questionTimer = setTimeout(() => {
    console.log('Time up for question');
    io.emit('timeUp');
    processAnswers(io);
  }, 10000);
}

function processAnswers(io: any) {
  if (gameState.questionTimer) {
    clearTimeout(gameState.questionTimer);
    gameState.questionTimer = null;
  }

  const currentQuestion = mockQuestions[gameState.currentQuestionIndex];
  
  Object.keys(gameState.players).forEach(socketId => {
    const answer = gameState.answers[socketId];
    const isCorrect = answer === currentQuestion.correctAnswer;
    
    if (isCorrect) {
      gameState.players[socketId].score += 1;
    }

    io.emit('playerAnswer', {
      playerId: gameState.players[socketId].name,
      answer: answer !== undefined ? answer : -1,
      isCorrect
    });
  });

  gameState.currentQuestionIndex++;

  setTimeout(() => {
    if (gameState.currentQuestionIndex < mockQuestions.length) {
      sendNextQuestion(io);
    } else {
      endGame(io);
    }
  }, 3000);
}

function endGame(io: any) {
  const scores: { [playerName: string]: number } = {};
  const playerNames = Object.keys(gameState.players);
  
  Object.keys(gameState.players).forEach(socketId => {
    const player = gameState.players[socketId];
    scores[player.name] = player.score;
  });

  let winner = '';
  let highestScore = -1;
  
  Object.keys(gameState.players).forEach(socketId => {
    const player = gameState.players[socketId];
    if (player.score > highestScore) {
      highestScore = player.score;
      winner = player.name;
    }
  });

  io.emit('gameEnd', { winner, scores });
  resetGame();
}

function resetGame() {
  if (gameState.questionTimer) {
    clearTimeout(gameState.questionTimer);
  }
  
  gameState = {
    players: {},
    currentQuestionIndex: 0,
    gameInProgress: false,
    questionTimer: null,
    answers: {}
  };
} 