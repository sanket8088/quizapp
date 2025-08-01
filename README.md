# 🧠 Real-time Quiz Game

A multiplayer quiz game built with Next.js and Socket.IO where two players compete in real-time with live countdown timers!

## 🎮 Features

- **Real-time multiplayer gameplay** - Two players join simultaneously
- **Live countdown timer** - Visual 10-second timer that changes color when time is running out
- **Instant feedback** - See who got each question right/wrong immediately
- **Automatic game flow** - No manual intervention needed between questions
- **Beautiful UI** - Modern gradient design with animations and transitions
- **Winner determination** - Automatic scoring and winner announcement
- **Play again functionality** - Reset and start new games instantly

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Run the Development Server
```bash
npm run dev
```

### 3. Play the Game
- Open two browser tabs/windows to `http://localhost:3000`
- Enter different player names in each tab
- Click "Join Game" and start competing!

## 📁 Project Architecture

This project follows a clean, modular architecture with clear separation of concerns:

```
nishantapp/
├── pages/                    # Next.js pages and API routes
│   ├── index.tsx            # Main game UI and client logic
│   ├── _app.tsx             # Next.js app wrapper
│   └── api/
│       └── socket.ts        # Socket.IO server and game logic
├── data/
│   └── questions.ts         # Mock question data and types
├── package.json             # Dependencies and scripts
├── next.config.js           # Next.js configuration
├── tsconfig.json            # TypeScript configuration
└── README.md               # This documentation
```

---

## 📄 File-by-File Explanation

### 🔹 `pages/index.tsx` - Main Game Interface
**Purpose**: The complete frontend React component that handles all game states and user interactions.

**Key Responsibilities**:
- **Socket Connection Management**: Initializes and manages Socket.IO client connection
- **Game State Management**: Handles all game phases (waiting, starting, question, results, ended)
- **Real-time Timer**: Implements countdown timer with visual feedback
- **User Interface**: Renders different UI states based on game phase
- **Player Interactions**: Handles name input, answer selection, and game reset

**Important Code Sections**:
```tsx
// Real-time countdown timer
useEffect(() => {
  let timer: NodeJS.Timeout;
  if (gameState.gamePhase === 'question' && gameState.timeLeft > 0) {
    timer = setInterval(() => {
      setGameState(prev => ({
        ...prev, 
        timeLeft: prev.timeLeft - 1
      }));
    }, 1000);
  }
  return () => clearInterval(timer);
}, [gameState.gamePhase, gameState.questionNumber]);
```

**Game States Handled**:
1. **Waiting**: Player name input and lobby
2. **Starting**: 2-second game start countdown
3. **Question**: Active question with timer and answer options
4. **Results**: Shows correct/incorrect answers after each question
5. **Ended**: Final scores and winner announcement

---

### 🔹 `pages/api/socket.ts` - Socket.IO Server & Game Logic
**Purpose**: Backend API route that handles Socket.IO server, game state, and all multiplayer logic.

**Key Responsibilities**:
- **Socket.IO Server Setup**: Initializes WebSocket server
- **Game State Management**: Tracks players, scores, current question, timers
- **Question Flow**: Manages question timing and progression
- **Answer Processing**: Evaluates answers and updates scores
- **Winner Determination**: Calculates final winner based on scores

**Core Game Logic Functions**:

```typescript
// Game initialization when 2 players join
function startGame(io: ServerIO) {
  gameState.gameInProgress = true;
  io.emit('gameStart');
  setTimeout(() => sendNextQuestion(io), 2000);
}

// Send questions with 10-second timers
function sendNextQuestion(io: ServerIO) {
  const currentQuestion = mockQuestions[gameState.currentQuestionIndex];
  io.emit('newQuestion', { question: currentQuestion, timeLeft: 10 });
  
  gameState.questionTimer = setTimeout(() => {
    io.emit('timeUp');
    processAnswers(io);
  }, 10000);
}

// Process answers and update scores
function processAnswers(io: ServerIO) {
  Object.keys(gameState.players).forEach(socketId => {
    const answer = gameState.answers[socketId];
    const isCorrect = answer === currentQuestion.correctAnswer;
    if (isCorrect) gameState.players[socketId].score += 1;
  });
}
```

**Socket Events Handled**:
- `joinGame`: Player joins with name
- `submitAnswer`: Player submits answer
- `disconnect`: Player leaves game

**Socket Events Emitted**:
- `playerJoined`: Notify about new player
- `gameStart`: Game begins
- `newQuestion`: Send question with timer
- `timeUp`: 10 seconds elapsed
- `playerAnswer`: Show player results
- `gameEnd`: Final scores and winner

---

### 🔹 `data/questions.ts` - Question Data & Types
**Purpose**: Contains all quiz questions and TypeScript type definitions.

**Structure**:
```typescript
export interface Question {
  id: number;
  question: string;
  options: string[];      // 4 multiple choice options
  correctAnswer: number;  // Index of correct option (0-3)
}

export const mockQuestions: Question[] = [
  {
    id: 1,
    question: "What is the capital of France?",
    options: ["London", "Berlin", "Paris", "Madrid"],
    correctAnswer: 2  // "Paris"
  },
  // ... 4 more questions
];
```

**Easy to Extend**: Simply add more questions to the `mockQuestions` array. The game automatically handles any number of questions.

---

### 🔹 `package.json` - Dependencies & Scripts
**Purpose**: Defines project dependencies, scripts, and metadata.

**Key Dependencies**:
- `next`: React framework for production
- `react` & `react-dom`: React library
- `socket.io`: WebSocket server library
- `socket.io-client`: WebSocket client library
- `typescript`: Type safety and development experience

**Scripts**:
- `npm run dev`: Start development server
- `npm run build`: Build for production
- `npm start`: Start production server

---

### 🔹 `next.config.js` - Next.js Configuration
**Purpose**: Basic Next.js configuration with React Strict Mode enabled.

```javascript
const nextConfig = {
  reactStrictMode: true,  // Enables additional checks and warnings
}
```

---

### 🔹 `tsconfig.json` - TypeScript Configuration
**Purpose**: TypeScript compiler configuration for Next.js project.

**Key Settings**:
- `strict: true`: Maximum type safety
- `moduleResolution: "bundler"`: Modern module resolution
- `jsx: "preserve"`: Let Next.js handle JSX compilation
- `paths: { "@/*": ["./*"] }`: Path mapping for imports

---

### 🔹 `pages/_app.tsx` - Next.js App Component
**Purpose**: Root component that wraps all pages in the application.

```tsx
export default function App({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
```

---

## 🔄 Game Flow Diagram

```
Player 1 & Player 2 Enter Names
           ↓
    Wait for Both Players
           ↓
    Game Starts (2 sec delay)
           ↓
    Question 1 Appears (10 sec timer)
           ↓
    Players Submit Answers
           ↓
    Show Results (3 sec)
           ↓
    Question 2... (repeat 5 times)
           ↓
    Calculate Winner
           ↓
    Show Final Scores
           ↓
    Option to Play Again
```

## 🛠️ Technical Implementation Details

### Real-time Communication
- **WebSockets**: Socket.IO for instant bidirectional communication
- **Event-driven**: All game state changes trigger socket events
- **Automatic reconnection**: Built-in connection reliability

### Timer Implementation
- **Client-side countdown**: React useEffect with setInterval
- **Server-side validation**: 10-second server timer as backup
- **Visual feedback**: Timer color changes and scaling when time is low

### State Management
- **React useState**: Local component state for UI
- **Socket events**: Distributed state updates via WebSocket
- **Automatic cleanup**: Timers and connections properly cleaned up

### Error Handling
- **Connection issues**: Automatic retry and user feedback
- **Player disconnection**: Game reset and notification
- **Invalid answers**: Graceful handling of edge cases

## 🎯 How to Customize

### Add More Questions
Edit `data/questions.ts`:
```typescript
export const mockQuestions: Question[] = [
  // Add your questions here
  {
    id: 6,
    question: "Your new question?",
    options: ["Option A", "Option B", "Option C", "Option D"],
    correctAnswer: 0
  }
];
```

### Change Timer Duration
In `pages/api/socket.ts`, modify the timeout:
```typescript
// Change 10000 to desired milliseconds
gameState.questionTimer = setTimeout(() => {
  processAnswers(io);
}, 15000); // 15 seconds instead of 10
```

### Modify Styling
The game uses inline styles for simplicity. Key style objects are in `pages/index.tsx`. Look for the `style` props to customize colors, fonts, and layout.

### Support More Players
Currently designed for 2 players. To support more:
1. Change `if (playerCount === 2)` to your desired number
2. Update UI to display more player information
3. Modify winner calculation for multiple players

## 🐛 Troubleshooting

### Issue: Players showing 0/2
**Solution**: Make sure the development server is running (`npm run dev`) and check browser console for connection errors.

### Issue: Timer not counting down
**Solution**: This should now be fixed with the real-time countdown implementation. Refresh both browser tabs.

### Issue: Game not starting with 2 players
**Solution**: Check the server logs in terminal. Each player join should show console messages.

### Issue: Answers not registering
**Solution**: Ensure both players are connected (check browser console) and try refreshing.

## 🚀 Production Deployment

To deploy this quiz game:

1. **Build the project**:
   ```bash
   npm run build
   ```

2. **Deploy to hosting service** (Vercel, Netlify, etc.)

3. **Environment considerations**:
   - Socket.IO requires WebSocket support
   - May need additional configuration for some hosting providers

---

## 📝 Summary

This quiz game demonstrates a complete real-time multiplayer application with:
- **Frontend**: React with TypeScript for type safety
- **Backend**: Next.js API routes with Socket.IO for real-time features
- **Architecture**: Clean separation between UI, game logic, and data
- **User Experience**: Smooth animations, visual feedback, and intuitive flow

Perfect for learning real-time web development concepts! 🎓✨ 