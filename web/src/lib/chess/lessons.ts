// The chess course. Everything is written here ahead of time; nothing is generated online.
// chess.test.ts plays through every step, so a wrong square or an impossible task fails the tests.
import { START_FEN } from "./engine";
import { pos, type Skill, type Step } from "./steps";

interface Info {
  id: string;
  icon: string;
  title: string;
  about: string;
}
export type Lesson = Info &
  (
    | { kind: "lesson"; steps: Step[]; skill?: Skill }
    | { kind: "practice"; skills: Skill[] }
  );
export interface Unit {
  title: string;
  icon: string;
  lessons: Lesson[];
}

const EMPTY = pos("");
const rank = (n: number) => [..."abcdefgh"].map((f) => f + n);
const file = (f: string) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => f + n);

export const UNITS: Unit[] = [
  {
    title: "Meet the pieces",
    icon: "🏰",
    lessons: [
      {
        id: "board", icon: "🗺️", title: "The chessboard", about: "Learn the squares and their names.", kind: "lesson", skill: "board",
        steps: [
          { t: "tell", fen: START_FEN, say: "Hi {name}! I'm Olive the owl. Chess is a game with two armies, white and black. I will teach you all of it, one little step at a time." },
          { t: "tell", fen: EMPTY, say: "This is the chessboard. It has light squares and dark squares, and pieces always stand inside a square." },
          { t: "tell", fen: EMPTY, marks: file("e"), say: "A line going up and down is called a file. Every file has a letter. This is the e file." },
          { t: "tell", fen: EMPTY, marks: rank(4), say: "A line going across is called a rank. Every rank has a number. This is rank 4." },
          { t: "tap", fen: EMPTY, squares: ["e4"], say: "Put the letter and the number together to get a name. Can you tap e4? Find the letter e, then go up to 4.", why: "Yes! That square is e4." },
          { t: "tap", fen: EMPTY, squares: ["b6"], say: "Now find b6.", why: "You found b6. You can read the map!" },
          { t: "tap", fen: EMPTY, squares: ["d4", "e4", "d5", "e5"], say: "The four squares in the very middle are special. Pieces are strongest there. Tap all four middle squares.", why: "That is the center. Remember it, we will come back to it!" },
          { t: "tap", fen: EMPTY, squares: ["h1"], say: "When you set up a board, there is a light square in the corner near your right hand. Tap the corner h1.", why: "Light on the right! Now the board is the right way around." },
          { t: "quiz", fen: START_FEN, options: ["White", "Black"], answer: 0, say: "One more secret. The same color always goes first. Which one do you think it is?", why: "White always goes first. Then you take turns, one move each." },
        ],
      },
      {
        id: "rook", icon: "🗼", title: "The rook", about: "The strong tower that goes in straight lines.", kind: "lesson", skill: "rook",
        steps: [
          { t: "tell", fen: pos("Rd4"), dots: "d4", say: "This is the rook. It looks like a castle tower. It goes straight: up, down, left or right, as far as it wants." },
          { t: "move", fen: pos("Rd4"), want: ["d4d8"], show: true, say: "Follow the arrow! Slide the rook all the way up.", why: "Zoom! In one move it crossed the board.", nope: "That is a rook move, but follow the arrow this time." },
          { t: "move", want: ["d8h8"], show: true, say: "Now slide it to the right.", why: "Great! Straight lines only, never slanted." },
          { t: "tell", fen: pos("Ra1 Pa4 Pd1"), dots: "a1", say: "A rook cannot jump. Its own pawns are in the way, so it has to stop before them." },
          { t: "move", fen: pos("Ra1", "Pa6"), want: ["a1a6"], show: true, say: "But if a black piece is in the way, you can take it! Land on its square.", why: "You took it! In chess you take a piece by moving onto its square." },
          { t: "move", fen: pos("Rc3", "Pc7 Bf6 Ne4"), want: ["c3c7"], say: "Your turn! The rook can take only one of these black pieces. Which one?", why: "Right! Only the pawn was in a straight line.", nope: "Rooks go straight. Look up, down, left and right." },
          { t: "stars", fen: pos("Ra1"), piece: "a1", stars: ["a7", "g7", "g2"], say: "Star time! Catch all the stars with the rook.", why: "You caught them all!" },
          { t: "stars", fen: pos("Ra1 Pa3 Pd1 Pb6"), piece: "a1", stars: ["b5", "h5"], say: "Now a maze. The pawns are walls. Find a way to the stars.", why: "What a clever path!" },
        ],
      },
      {
        id: "bishop", icon: "⛪", title: "The bishop", about: "The slider that goes slanted and stays on one color.", kind: "lesson", skill: "bishop",
        steps: [
          { t: "tell", fen: pos("Bd4"), dots: "d4", say: "This is the bishop. It moves slanted, from corner to corner of the squares. We call that a diagonal." },
          { t: "move", fen: pos("Bc1"), want: ["c1h6"], show: true, say: "Slide the bishop along the diagonal.", why: "Lovely! It can go as far as it wants, just like the rook." },
          { t: "quiz", fen: pos("Bd4"), options: ["Yes", "No, never"], answer: 1, say: "This bishop stands on a dark square. Can it ever land on a light square?", why: "Never! It stays on its color for the whole game. That is why you get two bishops, one for each color." },
          { t: "move", fen: pos("Be2", "Nb5 Rh4 Pe6"), want: ["e2b5"], say: "Which black piece can the bishop take?", why: "Yes! The knight was on the diagonal.", nope: "Bishops go slanted. Follow the diagonals with your finger." },
          { t: "tap", fen: pos("Bb2 Pc3"), movesOf: "b2", say: "A bishop cannot jump either. Tap every square this bishop can go to.", why: "Perfect. The pawn blocks the long diagonal." },
          { t: "stars", fen: pos("Bc1"), piece: "c1", stars: ["h6", "f8", "a3"], say: "Catch the stars with the bishop!", why: "Super slanted sliding!" },
          { t: "stars", fen: pos("Bf1 Pg2 Pc4"), piece: "f1", stars: ["b5", "f3"], say: "Watch out for the pawns. Can you still catch both stars?", why: "You found a way around!" },
        ],
      },
      { id: "p-sliders", icon: "🎯", title: "Practice: rook and bishop", about: "Square names, straight lines and diagonals.", kind: "practice", skills: ["board", "rook", "bishop"] },
      {
        id: "queen", icon: "👸", title: "The queen", about: "The strongest piece of all.", kind: "lesson", skill: "queen",
        steps: [
          { t: "tell", fen: pos("Qd4"), dots: "d4", say: "Meet the queen, the strongest piece! She moves like a rook and like a bishop. Straight or slanted, as far as she wants." },
          { t: "move", fen: pos("Qd1"), want: ["d1d7"], show: true, say: "Move her straight, like a rook.", why: "Just like a rook!" },
          { t: "move", want: ["d7h3"], show: true, say: "Now slanted, like a bishop.", why: "And just like a bishop!" },
          { t: "quiz", fen: pos("Qd4 Pd5"), options: ["Yes", "No"], answer: 1, fact: { legal: ["d4d6", false] }, say: "The queen is very strong, but can she jump over her own pawn?", why: "No jumping, even for a queen." },
          { t: "move", fen: pos("Qb2", "Rh8 Nc4 Pd3"), want: ["b2h8"], say: "Look far away. Which black piece can the queen take?", why: "All the way into the corner! Queens can see far.", nope: "She cannot reach that one. Check the long lines, all the way to the corners." },
          { t: "stars", fen: pos("Qd1"), piece: "d1", stars: ["g4", "g8", "a2"], say: "Catch the stars! You can do it in three moves.", why: "The queen flies across the board!" },
        ],
      },
      {
        id: "king", icon: "👑", title: "The king", about: "The most important piece. Keep him safe!", kind: "lesson", skill: "king",
        steps: [
          { t: "tell", fen: pos("Kd4"), dots: "d4", say: "This is the king. He is the most important piece. If your king is trapped, the game is over! He walks one step in any direction." },
          { t: "move", fen: pos("Ke1"), want: ["e1e2"], show: true, say: "Take one step forward.", why: "One small step for the king." },
          { t: "tap", fen: pos("Kc3"), movesOf: "c3", say: "Tap all the squares this king can step to.", why: "Eight squares, all around him." },
          { t: "move", fen: pos("Ke4", "Pe5"), want: ["e4e5"], say: "The king can take pieces too, if they are right next to him. Take the pawn!", why: "Yum! A brave king." },
          { t: "tell", fen: pos("Kd4", "Rh5"), danger: ["h5a5"], dots: "d4", say: "But the king may never step into danger. The black rook guards this whole line, so the king must stay off it." },
          { t: "tap", fen: pos("Kd4", "Rh5"), movesOf: "d4", say: "Tap all the squares that are safe for the king.", why: "Those are all the safe steps. Always look before the king walks!" },
          { t: "stars", fen: pos("Ke1"), piece: "e1", stars: ["e3", "f4"], say: "Walk to the stars, one step at a time.", why: "Slow, but he got there!" },
        ],
      },
      {
        id: "knight", icon: "🐴", title: "The knight", about: "The jumping horse that moves in an L.", kind: "lesson", skill: "knight",
        steps: [
          { t: "tell", fen: pos("Nd4"), arrows: ["d4d6", "d6e6"], say: "This is the knight, the horse! It moves in a letter L. Two squares straight, then one to the side." },
          { t: "tell", fen: pos("Nd4"), dots: "d4", say: "It can make that L in any direction. Here are all the places it can jump to." },
          { t: "move", fen: pos("Nd4"), want: ["d4e6"], show: true, say: "Try it. Two up, one to the right.", why: "Hop! Did you see? It started on a dark square and landed on a light one. It switches color every time." },
          { t: "move", fen: "8/8/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1", want: ["g1f3"], show: true, say: "The knight is the only piece that can jump over others. Jump over the pawns!", why: "Boing! Right over their heads." },
          { t: "move", fen: pos("Nc3", "Pd5 Rc6 Bf3"), want: ["c3d5"], say: "Which black piece can the knight take? Count: two, then one.", why: "Two up and one to the side. Yes!", nope: "Count the L: two squares straight, then one to the side." },
          { t: "tap", fen: pos("Na1"), movesOf: "a1", say: "In the corner a knight has only two jumps. Can you find both?", why: "Only two! In the middle it has eight. That is why knights love the middle." },
          { t: "tap", fen: pos("Ne4"), movesOf: "e4", say: "Now a knight in the middle. Find all eight jumps!", why: "All eight! That was a hard one." },
          { t: "stars", fen: pos("Nb1"), piece: "b1", stars: ["c3", "d5", "f6"], say: "Hop from star to star!", why: "What a good rider you are!" },
        ],
      },
      { id: "p-royals", icon: "🎯", title: "Practice: queen, king and knight", about: "Slide, step and jump until it feels easy.", kind: "practice", skills: ["queen", "king", "knight"] },
      {
        id: "pawn", icon: "🌱", title: "The pawn", about: "Small steps forward, but it takes slanted.", kind: "lesson", skill: "pawn",
        steps: [
          { t: "tell", fen: pos("Pa2 Pb2 Pc2 Pd2 Pe2 Pf2 Pg2 Ph2"), say: "These are the pawns. They are small, but you have eight of them! Pawns only walk forward, never back." },
          { t: "move", fen: pos("Pe2"), want: ["e2e4"], show: true, say: "On its very first move, a pawn may take one step or two. Take two steps!", why: "Good start! Two steps are allowed only on the first move." },
          { t: "move", want: ["e4e5"], show: true, say: "After that, it goes one step at a time.", why: "One step. Slow and steady." },
          { t: "tell", fen: pos("Pe4", "Pe5"), marks: ["e5"], say: "If something is right in front of a pawn, the pawn is stuck. It cannot take forward." },
          { t: "move", fen: pos("Pe4", "Pd5 Pe5"), want: ["e4d5"], show: true, say: "Pawns are funny. They walk straight, but they take slanted, one step to the side and forward. Take the pawn!", why: "Straight to walk, slanted to take. Remember that!" },
          { t: "tap", fen: pos("Pe4", "Pd5 Pe5 Nf5"), movesOf: "e4", say: "Tap all the squares this pawn can go to now.", why: "It is blocked in front, but it can take on both sides." },
          { t: "quiz", fen: pos("Pe4", "Rd3"), options: ["Yes", "No"], answer: 1, fact: { legal: ["e4d3", false] }, say: "Can this pawn take the rook that is behind it?", why: "No. Pawns never go backwards, so think before you push one!" },
        ],
      },
      {
        id: "promote", icon: "✨", title: "A pawn becomes a queen", about: "Bring a pawn to the other side for a big surprise.", kind: "lesson", skill: "promote",
        steps: [
          { t: "tell", fen: pos("Pb7"), arrows: ["b7b8"], say: "Pawns have a magic power. If a pawn gets all the way to the other side, it turns into a better piece!" },
          { t: "move", fen: pos("Pb6"), want: ["b6b7"], show: true, say: "Walk the pawn forward.", why: "Only one more step!" },
          { t: "move", want: ["b7b8q"], show: true, say: "Now step onto the last square and pick the queen.", why: "Ta-da! A new queen! We call this promotion.", nope: "You could, but the queen is the strongest. Pick the queen!" },
          { t: "quiz", fen: pos("Qd1 Pb7", "Ke7"), options: ["Yes, two queens!", "No, only one"], answer: 0, say: "You still have your first queen. Can you get another one?", why: "Yes! You can even have three queens if enough pawns make it." },
          { t: "move", fen: pos("Pb7", "Rb8 Nc8"), want: ["b7c8q"], say: "The way ahead is blocked. Can this pawn still become a queen?", why: "It took slanted and became a queen in the same move. Wow!", nope: "Remember, pawns take slanted. And pick the queen!" },
        ],
      },
      {
        id: "race", icon: "🏁", title: "Game: the pawn race", about: "A mini-game against Olive with pawns only.", kind: "lesson",
        steps: [
          { t: "tell", fen: "8/2pppp2/8/8/8/8/2PPPP2/8 w - - 0 1", say: "Let's play our first game! We only have pawns. The first one to bring a pawn to the other side wins." },
          { t: "move", fen: pos("Pb5 Pf4", "Pf5"), want: ["b5b6"], say: "A tip first. When no black pawn can stop your pawn, run! Which pawn can run?", why: "Yes! Nothing stands in its way. That is called a passed pawn.", nope: "That one is stuck behind a black pawn." },
          { t: "play", fen: "8/2pppp2/8/8/8/8/2PPPP2/8 w - - 0 1", mode: "pawns", say: "Ready? You are white, so you go first. Walk straight, take slanted!", why: "Good game! Pawns are easy to push but they can never go back." },
        ],
      },
      {
        id: "setup", icon: "🧱", title: "Set up your army", about: "Where every piece starts.", kind: "lesson", skill: "setup",
        steps: [
          { t: "tell", fen: START_FEN, marks: rank(2), say: "Here is the whole army! The pawns stand in front like a wall." },
          { t: "tell", fen: START_FEN, marks: ["a1", "h1", "b1", "g1", "c1", "f1"], say: "Behind them, from the corners in: rook, knight, bishop. The same on both sides." },
          { t: "tell", fen: START_FEN, marks: ["d1", "e1"], say: "The queen stands on her own color. The white queen starts on a light square. The king stands next to her." },
          { t: "tap", fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBN1 w - - 0 1", squares: ["h1"], say: "Oh no, a rook is missing! Tap the square where it belongs.", why: "Rooks go in the corners." },
          { t: "tap", fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/R1BQKBNR w - - 0 1", squares: ["b1"], say: "Now a knight ran away. Where does it live?", why: "The knight lives next to the rook." },
          { t: "tap", fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w - - 0 1", squares: ["d1"], say: "Where does the queen start?", why: "The white queen on a light square. Her own color!" },
          { t: "tap", fen: "rnbq1bnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1", squares: ["e8"], say: "The black king is missing too. Tap his square.", why: "Kings look at each other across the board. You can set up a real board now!" },
        ],
      },
      { id: "p-pawns", icon: "🎯", title: "Practice: pawns and all the pieces", about: "Mix everything you know about how pieces move.", kind: "practice", skills: ["pawn", "promote", "setup", "knight", "queen"] },
    ],
  },
  {
    title: "Take and stay safe",
    icon: "🛡️",
    lessons: [
      {
        id: "values", icon: "💎", title: "What pieces are worth", about: "Count points to know which piece is better.", kind: "lesson", skill: "values",
        steps: [
          { t: "tell", fen: pos("Pb4 Nc4 Bd4 Re4 Qf4"), say: "Some pieces are stronger, so they are worth more points. A pawn is 1. A knight is 3. A bishop is 3. A rook is 5. And the queen is 9!" },
          { t: "tell", fen: pos("Ke4"), marks: ["e4"], say: "The king has no number. You can never lose him, so he is worth the whole game." },
          { t: "quiz", fen: pos("Rc4 Bf4"), options: ["Rook", "Bishop"], answer: 0, say: "Which one is worth more?", why: "The rook is 5 and the bishop is 3." },
          { t: "quiz", fen: pos("Nc4 Pe4 Pf4"), options: ["The knight", "Two pawns"], answer: 0, say: "What is worth more, one knight or two pawns?", why: "The knight is 3. Two pawns are only 2." },
          { t: "quiz", fen: pos("Qc4 Re4 Rg4"), options: ["The queen", "Two rooks"], answer: 1, say: "This one is tricky. The queen, or two rooks together?", why: "Five and five make 10. That is one more than the queen!" },
          { t: "move", fen: pos("Rd4 Kg1", "Qd8 Nh4 Kg8"), want: ["d4d8"], say: "Your rook can take the knight or the queen. Which is better?", why: "Nine points! Always look for the biggest prize.", nope: "That gives you 3 points. Can you find something bigger?" },
        ],
      },
      {
        id: "free", icon: "🎁", title: "Free pieces", about: "Spot pieces that nobody is guarding.", kind: "lesson", skill: "free",
        steps: [
          { t: "move", fen: pos("Bc1 Kg1", "Ng5 Pe6 Kh8"), want: ["c1g5"], show: true, say: "This knight has no friends to guard it. It is free! Take it.", why: "A free piece is like a present. Nobody can take you back." },
          { t: "tell", fen: pos("Qd1 Kg1", "Nd5 Pe6 Kg8"), danger: ["e6d5"], say: "This knight has a guard. If your queen takes it, the pawn takes your queen. That would be a bad deal!" },
          { t: "move", fen: pos("Qd1 Kg1", "Nd5 Pe6 Ra4 Kg8"), goal: "free", say: "One black piece is free and one is guarded. Take the free one.", why: "Good eyes! Nobody was guarding the rook.", nope: "Careful! Is somebody guarding that piece?" },
          { t: "move", fen: pos("Nf3 Kg1 Pg2", "Pe5 Ng5 Pd6 Kg8"), goal: "free", say: "Look for guards first. What can your knight take for free?", why: "Yes! Always ask: is it free?", nope: "Stop and look. Who could take you back?" },
          { t: "quiz", fen: pos("Rd1 Kg1", "Bd6 Pc7 Kg8"), arrows: ["d1d6"], options: ["Yes, it is free", "No, it has a guard"], answer: 1, fact: { goodTake: ["d1d6", false] }, say: "Can the rook take this bishop for free?", why: "The pawn on c7 is the guard. You would lose your rook." },
          { t: "move", fen: pos("Qe2 Bc4 Kg1 Pf2 Pg2 Ph2", "Rd8 Bb4 Pd5 Pa5 Pc6 Nh5 Kf8"), goal: "free", say: "A big one! Lots of pieces. Can your queen or your bishop take something for free?", why: "You checked them all. That is real chess thinking!", nope: "That one has a guard. Keep looking!" },
        ],
      },
      {
        id: "safe", icon: "🛡️", title: "Keep your pieces safe", about: "Three ways to save a piece that is in danger.", kind: "lesson", skill: "safe",
        steps: [
          { t: "tell", fen: pos("Nd4 Kg1", "Pe5 Pd6 Kg8"), danger: ["e5d4"], say: "Uh-oh! The pawn wants to take your knight. After every black move, ask: is one of my pieces in danger?" },
          { t: "move", fen: pos("Nd4 Kg1", "Pe5 Pd6 Kg8"), goal: "rescue", say: "The first way is to run away. Move the knight to a safe square.", why: "Safe! Nobody can take it there.", nope: "It is still not safe. Look at what black can take." },
          { t: "move", fen: pos("Nd4 Pc2 Kg1", "Rd8 Kg8"), want: ["c2c3"], show: true, say: "The second way is to guard it. Put your pawn behind the knight.", why: "Now if the rook takes the knight, your pawn takes the rook. Five points for three!" },
          { t: "move", fen: pos("Qd1 Ph3 Kg1", "Bg4 Kg8"), want: ["h3g4", "d1g4"], say: "The third way is the best: take the attacker! The bishop attacks your queen. Can you take it?", why: "No more danger, and you won a piece!", nope: "You can do better. Take the bishop!" },
          { t: "move", fen: pos("Bc4 Kg1 Pf2 Pg2 Ph2 Pa2", "Pd5 Pe6 Kg8 Pg7"), goal: "rescue", say: "Your turn. Your bishop is in danger. Save it!", why: "Well saved!", nope: "Black can still win something. Try another way." },
          { t: "move", fen: pos("Rd1 Nf3 Kg1 Pf2 Pg2 Ph2", "Bg4 Kg8 Pf7 Pg7 Ph7 Pb7"), goal: "rescue", say: "This is sneaky. The bishop attacks your knight. Is anything else behind it? Keep everything safe.", why: "Great! Everything has a friend now.", nope: "Check again. Can the bishop still win something?" },
        ],
      },
      {
        id: "trade", icon: "⚖️", title: "Good trades, bad trades", about: "When to swap pieces and when to say no.", kind: "lesson", skill: "trade",
        steps: [
          { t: "tell", fen: pos("Bh4 Kg1", "Rd8 Ke8"), arrows: ["h4d8"], danger: ["e8d8"], say: "Sometimes you take a piece and then they take you back. That is a trade. Count the points before you do it!" },
          { t: "move", fen: pos("Bh4 Kg1", "Rd8 Ke8"), want: ["h4d8"], show: true, reply: "e8d8", say: "Your bishop is 3 and the rook is 5. Make the trade!", why: "You gave 3 and got 5. That is a good trade!" },
          { t: "quiz", fen: pos("Rd1 Kg1", "Nd5 Pe6 Kg8"), arrows: ["d1d5"], options: ["Yes", "No"], answer: 1, fact: { goodTake: ["d1d5", false] }, say: "Should your rook take this knight?", why: "You would get 3 and lose 5. Say no!" },
          { t: "tell", fen: pos("Nf3 Re1 Kg1", "Pe5 Nc6 Kg8"), arrows: ["f3e5", "e1e5"], danger: ["c6e5"], say: "Count helpers! Two white pieces attack this pawn. Only one black piece guards it. Two is more than one!" },
          { t: "move", want: ["f3e5"], reply: "c6e5", say: "Take it with the smaller piece first.", why: "Black took back, but you are not finished.", nope: "Start with your smaller piece, the knight." },
          { t: "move", want: ["e1e5"], say: "Now take back!", why: "You won a knight and a pawn for your knight. More attackers than guards means go!" },
          { t: "quiz", fen: pos("Nc3 Kg1 Qd1 Pa2", "Nd5 Pc6 Kg8 Qd8"), arrows: ["c3d5"], options: ["It is a fair trade", "It is a terrible idea"], answer: 0, say: "What if your knight takes this knight, and the pawn takes back?", why: "Three for three is fair. Fair trades are extra good when you already have more pieces." },
        ],
      },
      { id: "p-safe", icon: "🎯", title: "Practice: take and stay safe", about: "Free pieces, danger and trades.", kind: "practice", skills: ["values", "free", "safe", "trade"] },
    ],
  },
  {
    title: "Check and checkmate",
    icon: "👑",
    lessons: [
      {
        id: "check", icon: "⚡", title: "Check!", about: "Attack the king.", kind: "lesson", skill: "check",
        steps: [
          { t: "tell", fen: pos("Re1 Kg1", "Ke8", { turn: "b" }), danger: ["e1e8"], say: "When a piece attacks the king, we say check! The king must get out of danger right away." },
          { t: "move", fen: pos("Bf1 Kg1", "Ke8"), want: ["f1b5"], show: true, say: "Give check with your bishop.", why: "Check! The bishop looks right at the king." },
          { t: "move", fen: pos("Ra1 Kg1", "Ke8"), goal: "check", say: "Now give check with the rook. There is more than one way!", why: "Check! You found a line to the king.", nope: "The rook has to look at the king in a straight line, and it must be safe there." },
          { t: "move", fen: pos("Ne4 Kg1", "Ke8"), goal: "check", say: "Can the knight give check?", why: "Check! Nobody can block a jumping knight.", nope: "Where would the knight have to stand to jump onto the king?" },
          { t: "quiz", fen: pos("Bb5 Kg1", "Ke8 Pd7", { turn: "b" }), options: ["Yes", "No"], answer: 1, fact: { status: "playing" }, say: "Is the black king in check?", why: "No. The pawn stands in between, so the king is safe." },
        ],
      },
      {
        id: "escape", icon: "🏃", title: "Getting out of check", about: "Run, block or take.", kind: "lesson", skill: "escape",
        steps: [
          { t: "tell", fen: pos("Ke1", "Re8 Kg8"), danger: ["e8e1"], say: "Now your king is in check. You must fix it now, no other move is allowed. There are three ways: run, block or take." },
          { t: "move", fen: pos("Ke1", "Re8 Kg8"), goal: "escape", say: "Run! Step the king away from the rook's line.", why: "Phew! The king ran away.", nope: "The king is still in check there." },
          { t: "move", fen: pos("Kg1 Pf2 Pg2 Ph2 Bd3", "Re1 Kg8"), want: ["d3f1"], show: true, say: "Block! The king cannot run, but your bishop can jump in between.", why: "The bishop is a shield for the king." },
          { t: "move", fen: pos("Kg1 Pf2 Pg2 Ph2 Ra1", "Re1 Kg8"), want: ["a1e1"], say: "Take! The rook that gives check is close to one of your pieces.", why: "The best answer of all. The attacker is gone!" },
          { t: "move", fen: pos("Kg1 Pf2 Pg2 Ph2 Nf3 Qd2", "Re1 Kg8 Pf7 Pg7 Ph7"), goal: "escape", say: "You choose now! Get out of check.", why: "Run, block or take. You know all three!" },
        ],
      },
      {
        id: "mate", icon: "🏆", title: "Checkmate!", about: "How to win the game.", kind: "lesson", skill: "mate",
        steps: [
          { t: "tell", fen: pos("Ra8 Kg1", "Kg8 Pf7 Pg7 Ph7", { turn: "b" }), danger: ["a8g8"], say: "Look at the black king. He is in check. He cannot run, nobody can block, and nobody can take the rook. That is checkmate. You win!" },
          { t: "move", fen: pos("Ra1 Kg1", "Kg8 Pf7 Pg7 Ph7"), goal: "mate", show: true, say: "The king is stuck behind his own pawns. Slide up and checkmate him!", why: "Checkmate! This one is called the back rank mate." },
          { t: "move", fen: pos("Qa7 Kg6", "Kg8"), want: ["a7g7", "a7a8", "a7b8"], say: "The queen and king work as a team. Can you checkmate?", why: "Checkmate! Your own king guards the squares next to him.", nope: "The black king can still get away. Try to put the queen right in front of him." },
          { t: "quiz", fen: pos("Ra8 Kg1", "Kg8 Pf7 Pg7", { turn: "b" }), options: ["Checkmate", "Only check"], answer: 1, fact: { status: "check" }, say: "Is this checkmate, or only check? Can the king run?", why: "Only check. The king can slip out to h7." },
          { t: "move", fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4", goal: "mate", say: "This happens in real games! Your queen and bishop look at the same pawn. Checkmate in one move!", why: "Checkmate! The bishop guards the queen, so the king cannot take her.", nope: "Look at the pawn on f7. Who attacks it?" },
          { t: "move", fen: pos("Rh6 Rg7 Kc1", "Kd8"), goal: "mate", say: "One rook already holds a line. Use the other one!", why: "Checkmate! Two rooks make a wall." },
        ],
      },
      {
        id: "stalemate", icon: "😮", title: "Oops, stalemate!", about: "The trap that turns a win into a draw.", kind: "lesson", skill: "status",
        steps: [
          { t: "tell", fen: pos("Qf7 Kg6", "Kh8", { turn: "b" }), say: "It is black's turn. The king is not in check, but he has no move at all. That is stalemate, and nobody wins. Oh no!" },
          { t: "quiz", fen: pos("Qg7 Kg6", "Kh8", { turn: "b" }), options: ["Checkmate", "Stalemate"], answer: 0, fact: { status: "checkmate" }, say: "And this one? Look: is the king in check?", why: "He is in check and he is stuck. Checkmate!" },
          { t: "quiz", fen: pos("Kb6 Pa7", "Ka8", { turn: "b" }), options: ["Checkmate", "Stalemate"], answer: 1, fact: { status: "stalemate" }, say: "What about this one?", why: "Nobody attacks the king, but he cannot move. Stalemate, a draw." },
          { t: "move", fen: pos("Qe7 Kg6", "Kh8"), goal: "mate", say: "Your turn. Find checkmate, and don't fall into the stalemate trap!", why: "Checkmate! When you are winning, make sure it is check or that the king still has a move.", nope: "Careful! That is not checkmate. The king must be in check and stuck." },
          { t: "quiz", fen: pos("Kg1", "Kg8"), options: ["White wins", "It is a draw"], answer: 1, fact: { status: "material" }, say: "Only the two kings are left. What happens?", why: "It is a draw. A king alone can never checkmate." },
        ],
      },
      { id: "p-mate", icon: "🎯", title: "Practice: checkmate detective", about: "Give check, escape check and find checkmates.", kind: "practice", skills: ["check", "escape", "mate", "status"] },
      {
        id: "ladder", icon: "🪜", title: "The ladder checkmate", about: "Two rooks chase the king up the board.", kind: "lesson",
        steps: [
          { t: "tell", fen: pos("Ra4 Rb1 Kg1", "Ke5"), danger: ["a4h4"], say: "Two rooks can win all by themselves. They climb like feet on a ladder. This rook holds a line, so the king cannot come down." },
          { t: "move", want: ["b1b5"], show: true, reply: "e5e6", say: "The other rook steps up and gives check.", why: "The king has to go up." },
          { t: "move", want: ["a4a6"], show: true, reply: "e6e7", say: "Now the first rook climbs past it.", why: "Up he goes again!" },
          { t: "move", want: ["b5b7"], show: true, reply: "e7e8", say: "Left foot, right foot.", why: "He is on the last line now." },
          { t: "move", want: ["a6a8"], say: "One more step. Finish it!", why: "Checkmate! You climbed the ladder." },
          { t: "move", fen: pos("Rh6 Rg1 Kb1", "Kd7"), want: ["g1g7"], reply: "d7d8", say: "Now you do it without arrows. Which rook climbs?", why: "Good climbing!", nope: "One rook holds the line. Move the other rook to the king's line." },
          { t: "move", want: ["h6h8"], say: "And finish!", why: "Checkmate! You know the ladder." },
          { t: "play", fen: pos("Ra1 Rb1 Kg1", "Ke5"), mode: "mate", say: "Now for real! I move the black king. Checkmate me with your two rooks. If the king comes close to a rook, slide that rook far away.", why: "You can win with two rooks!" },
        ],
      },
      {
        id: "queenmate", icon: "👸", title: "Queen and king checkmate", about: "The most common way to finish a game.", kind: "lesson",
        steps: [
          { t: "tell", fen: pos("Qg5 Ke5", "Kh7"), marks: file("g"), say: "A queen needs the king's help to checkmate. First the queen makes a small box. The black king cannot cross this line." },
          { t: "move", want: ["e5f6"], show: true, reply: "h7h8", say: "The queen waits, and your king walks closer.", why: "Good. The black king is still in his box." },
          { t: "move", want: ["f6f7"], show: true, reply: "h8h7", say: "Even closer!", why: "Now he is next to the box." },
          { t: "move", goal: "mate", say: "Now the queen gives a kiss. Put her right in front of the king, where your king guards her.", why: "Checkmate! Box, walk, kiss.", nope: "Put the queen next to the black king, with your king guarding her." },
          { t: "quiz", fen: pos("Qf7 Kg5", "Kh8", { turn: "b" }), options: ["Stalemate, be careful", "Checkmate"], answer: 0, fact: { status: "stalemate" }, say: "What went wrong here?", why: "The box was too tight. Always leave the king one square until you give checkmate." },
          { t: "play", fen: pos("Qa5 Kf4", "Kf7"), mode: "mate", say: "Your turn to do it all. Make the box, walk your king closer, then checkmate me!", why: "Box, walk, kiss. Now you can finish a real game!" },
        ],
      },
    ],
  },
  {
    title: "Special moves",
    icon: "🪄",
    lessons: [
      {
        id: "castle", icon: "🏰", title: "Castling", about: "Two pieces move at once to hide the king.", kind: "lesson", skill: "castle",
        steps: [
          { t: "tell", fen: pos("Ke1 Rh1 Pf2 Pg2 Ph2", "Kg8", { castling: "K" }), arrows: ["e1g1", "h1f1"], say: "This is a magic move called castling. The king jumps two steps to the side, and the rook hops over him." },
          { t: "move", fen: pos("Ke1 Rh1 Pf2 Pg2 Ph2", "Kg8", { castling: "K" }), want: ["e1g1"], show: true, say: "Move your king two squares to the right. The rook follows by itself.", why: "Your king is safe behind his pawns, and the rook is ready to play." },
          { t: "move", fen: pos("Ke1 Ra1 Pa2 Pb2 Pc2", "Kg8", { castling: "Q" }), want: ["e1c1"], show: true, say: "You can castle on the other side too. Again, the king goes two steps.", why: "That is the long way. It works just the same." },
          { t: "tell", fen: pos("Ke1 Rh1 Bf1 Pf2 Pg2 Ph2", "Kg8", { castling: "K" }), marks: ["f1", "g1"], say: "There are rules. The squares between the king and the rook must be empty, and neither of them may have moved before." },
          { t: "quiz", fen: pos("Ke1 Rh1 Pf2 Pg2 Ph2", "Re8 Kg8", { castling: "K" }), options: ["Yes", "No"], answer: 1, fact: { legal: ["e1g1", false] }, say: "The king is in check. Can he castle now?", why: "No. You can never castle out of check." },
          { t: "quiz", fen: pos("Ke1 Rh1 Pg2 Ph2", "Rf8 Kg8", { castling: "K" }), options: ["Yes", "No"], answer: 1, fact: { legal: ["e1g1", false] }, say: "The rook looks at f1. The king would have to walk through that square. Can he castle?", why: "No. He may not pass through danger." },
          { t: "move", fen: "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 5", want: ["e1g1"], say: "This is from a real game. Make your king safe!", why: "Perfect! Try to castle early in every game.", nope: "That is allowed, but bring your king to safety. Two steps toward the rook!" },
        ],
      },
      {
        id: "passant", icon: "👻", title: "En passant", about: "The sneaky pawn move almost nobody knows.", kind: "lesson", skill: "passant",
        steps: [
          { t: "tell", fen: pos("Pe5", "Pd7", { turn: "b" }), arrows: ["d7d5"], say: "Here is a secret move with a French name, en passant. It means in passing. A black pawn wants to sneak past yours with two steps." },
          { t: "move", fen: pos("Pe5", "Pd5", { ep: "d6" }), want: ["e5d6"], show: true, say: "It landed right beside your pawn. You may take it as if it had moved only one step!", why: "Got you! Your pawn moves slanted, and the sneaky pawn is gone." },
          { t: "quiz", fen: pos("Pe5", "Pd5"), options: ["Yes", "No, too late"], answer: 1, fact: { legal: ["e5d6", false] }, say: "You must do it right away. If you play something else first, can you still do it next turn?", why: "Too late! En passant works only on the very next move." },
          { t: "move", fen: pos("Pb5 Pg2 Kg1", "Pc5 Pg7 Kg8", { ep: "c6" }), want: ["b5c6"], say: "Black just moved the c pawn two steps. Catch it!", why: "Now you know a move that surprises even grown-ups!", nope: "Look at the pawn that just landed beside yours." },
        ],
      },
      { id: "p-special", icon: "🎯", title: "Practice: special moves", about: "Castling, en passant and new queens.", kind: "practice", skills: ["castle", "passant", "promote", "mate"] },
    ],
  },
  {
    title: "Clever tricks",
    icon: "🦊",
    lessons: [
      {
        id: "fork", icon: "🍴", title: "The fork", about: "Attack two pieces at once.", kind: "lesson", skill: "fork",
        steps: [
          { t: "tell", fen: pos("Nc7 Kg1", "Ke8 Ra8 Pa7 Pb7", { turn: "b" }), danger: ["c7e8", "c7a8"], say: "A fork is one piece attacking two pieces at the same time. Black can only save one of them!" },
          { t: "move", fen: pos("Nd5 Kg1", "Ke8 Ra8 Pa7 Pb7"), want: ["d5c7"], show: true, reply: "e8d7", say: "Jump in and fork the king and the rook.", why: "The king has to move." },
          { t: "move", want: ["c7a8"], say: "Now grab your prize.", why: "A whole rook! Knights are the best at forks." },
          { t: "move", fen: pos("Pd4 Pe4 Kg1", "Nc6 Re6 Kg8"), want: ["d4d5"], show: true, reply: "e6e8", say: "Even a little pawn can fork. Step forward!", why: "It attacks the knight and the rook. The rook ran away." },
          { t: "move", want: ["d5c6"], say: "Take what is left.", why: "A knight for free. Good job, little pawn!" },
          { t: "move", fen: pos("Qd1 Kg1 Pf2 Pg2 Ph2", "Ke8 Bh4 Pf7"), want: ["d1a4"], reply: "e8f8", say: "Now find a fork with the queen. Give check and attack the bishop at the same time.", why: "Check, and the bishop is attacked too!", nope: "Look for a square that sees the king and the bishop." },
          { t: "move", want: ["a4h4"], say: "Take the bishop!", why: "Forks win pieces. Look for them in every game." },
        ],
      },
      {
        id: "pin", icon: "📌", title: "The pin", about: "Freeze a piece so it cannot move.", kind: "lesson", skill: "pin",
        steps: [
          { t: "move", fen: pos("Bf1 Kg1 Pd4", "Ke8 Nc6 Pa7"), want: ["f1b5"], show: true, say: "The knight stands in front of its king. Point your bishop at it.", why: "The knight is pinned! It is stuck, like a note on a wall." },
          { t: "quiz", fen: pos("Bb5 Kg1 Pd4", "Ke8 Nc6 Pa7", { turn: "b" }), options: ["Yes", "No, it is stuck"], answer: 1, fact: { legal: ["c6d4", false] }, say: "Can the black knight move away now?", why: "If it moved, the king would be in check. So it may not move at all." },
          { t: "move", fen: pos("Bb5 Pd4 Kg1", "Ke8 Nc6 Pa7"), want: ["d4d5"], show: true, reply: "e8e7", say: "A pinned piece cannot run. So attack it again with a small piece!", why: "It is in big trouble." },
          { t: "move", want: ["d5c6", "b5c6"], say: "Now win the knight.", why: "Pin it, attack it, take it!" },
          { t: "move", fen: pos("Ra1 Kf1", "Ke8 Qe5 Pa7"), want: ["a1e1"], say: "The queen is in front of her king. Which move pins her?", why: "The queen is stuck. She is worth 9 and your rook only 5, so you win a lot!", nope: "Put your rook on the same line as the queen and the king." },
        ],
      },
      {
        id: "skewer", icon: "🍢", title: "The skewer", about: "Attack through one piece to win the one behind.", kind: "lesson", skill: "skewer",
        steps: [
          { t: "tell", fen: pos("Re1 Kg1", "Ke5 Qe8", { turn: "b" }), danger: ["e1e8"], say: "A skewer is like a pin turned around. The big piece is in front. When it steps away, you take the piece behind it." },
          { t: "move", fen: pos("Ra1 Kg1", "Ke5 Qe8"), want: ["a1e1"], show: true, reply: "e5d4", say: "Check the king through the line.", why: "The king must step aside. And who is behind him?" },
          { t: "move", want: ["e1e8"], say: "Take the prize!", why: "You won the queen!" },
          { t: "move", fen: pos("Bd1 Kf1", "Kd5 Rg8"), want: ["d1b3"], reply: "d5d6", say: "Now with a bishop. The king and the rook are on the same diagonal.", why: "Check! The king has to go.", nope: "Find the diagonal with the king and the rook on it." },
          { t: "move", want: ["b3g8"], say: "And now?", why: "Skewered! Look for two pieces standing on one line." },
        ],
      },
      {
        id: "discover", icon: "🎭", title: "The surprise attack", about: "Move one piece and another one attacks.", kind: "lesson", skill: "discover",
        steps: [
          { t: "tell", fen: pos("Re1 Ne4 Kg1", "Ke8 Qa6"), arrows: ["e1e4"], say: "Your knight is hiding a rook behind it. When the knight moves, the rook suddenly gives check! It is like opening a curtain." },
          { t: "move", want: ["e4c5"], show: true, reply: "e8f7", say: "Jump away with the knight, and attack the queen on the way!", why: "The rook gives check, so black has no time to save the queen." },
          { t: "move", want: ["c5a6"], say: "Take her!", why: "Two attacks with one move. Sneaky and strong!" },
          { t: "move", fen: pos("Bb2 Nd4 Kg1", "Kh8 Rb7"), want: ["d4c6", "d4b5", "d4f5", "d4e6", "d4f3", "d4b3", "d4c2", "d4e2"], say: "Find another curtain. Which piece should move so the bishop gives check?", why: "Surprise! Check from the bishop." },
          { t: "move", fen: pos("Bg2 Ne4 Kg1", "Ka8 Rb8 Pa7"), want: ["e4c5", "e4d6", "e4f6", "e4c3", "e4d2", "e4f2", "e4g3", "e4g5"], say: "Open the curtain again! The bishop is hiding behind the knight.", why: "Check from far away! The bishop was waiting behind the curtain." },
        ],
      },
      { id: "p-tricks", icon: "🎯", title: "Practice: clever tricks", about: "Forks, pins, skewers and surprises.", kind: "practice", skills: ["fork", "pin", "skewer", "discover"] },
    ],
  },
  {
    title: "Think like a champion",
    icon: "🧠",
    lessons: [
      {
        id: "opening", icon: "🚀", title: "A strong start", about: "Three golden rules for the first moves.", kind: "lesson", skill: "opening",
        steps: [
          { t: "tell", fen: START_FEN, marks: ["d4", "e4", "d5", "e5"], say: "A good start has three golden rules. One: put a pawn in the middle. Two: wake up your knights and bishops. Three: castle!" },
          { t: "move", fen: START_FEN, want: ["e2e4"], show: true, reply: "e7e5", say: "Rule one. Put a pawn in the middle.", why: "It takes space, and it opens a door for your bishop and your queen." },
          { t: "move", want: ["g1f3"], show: true, reply: "b8c6", say: "Rule two. Wake up a knight. It also attacks the pawn on e5!", why: "Black guards the pawn with a knight. Good move too." },
          { t: "move", want: ["f1c4"], show: true, reply: "f8c5", say: "Wake up your bishop. It looks at f7, a weak spot near the king.", why: "Two pieces are awake, and the way is clear to castle." },
          { t: "move", want: ["e1g1"], say: "Rule three. Do you remember how to castle?", why: "Your king is safe. What a great start!", nope: "Move your king two steps to the right." },
          { t: "quiz", fen: START_FEN, options: ["Pawn to e4", "Pawn to a4"], answer: 0, say: "Which first move is better?", why: "The one in the middle! A pawn on the edge does not help your pieces." },
          { t: "quiz", fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", options: ["Knights and bishops", "The queen"], answer: 0, say: "Who should come out first?", why: "If the queen comes out too early, small pieces chase her around." },
        ],
      },
      {
        id: "scholar", icon: "🧯", title: "Stop the four-move trick", about: "Defend against the most famous trap.", kind: "lesson",
        steps: [
          { t: "tell", fen: "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3", danger: ["h5f7", "c4f7"], say: "Now you play black. White's queen and bishop both look at the pawn on f7. White wants checkmate on the next move!" },
          { t: "move", want: ["g7g6"], show: true, reply: "h5f3", say: "Push this pawn. It blocks the queen and attacks her too.", why: "She had to run away. But she looks at f7 again!" },
          { t: "move", want: ["g8f6"], show: true, say: "Jump in the way with your knight.", why: "Blocked, and your knight is awake. White's trick did not work, and you are doing great." },
          { t: "move", fen: "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3", goal: "nomate", say: "Now without arrows. Stop the checkmate!", why: "No checkmate today!", nope: "White can still checkmate on f7. Block the queen or guard the pawn." },
        ],
      },
      {
        id: "think", icon: "🔍", title: "Stop, look, think", about: "Three questions to ask before every move.", kind: "lesson", skill: "think",
        steps: [
          { t: "tell", fen: START_FEN, say: "Champions ask three questions. One: what does the other side want? Two: can I give check, take something or attack something? Three: is my move safe?" },
          { t: "move", fen: pos("Kg1 Pf2 Pg2 Ph2 Nb5", "Re8 Kg8 Pf7 Pg7 Ph7"), goal: "nomate", say: "Question one. What does black want? Look at the rook, and stop it!", why: "You saw the danger! Pushing a pawn near the king makes a little window to escape.", nope: "Black can still go to e1 and checkmate you. Try again." },
          { t: "move", fen: pos("Qe2 Kg1 Pf2 Pg2 Ph2", "Kg8 Pf7 Pg7 Ph7 Rb2"), goal: "mate", say: "Question two. You could take the rook. But look at every check first. Is there something even better?", why: "Checkmate beats everything! When you see a good move, look for a better one.", nope: "Not bad, but there is a checkmate here. Look at your checks." },
          { t: "quiz", fen: pos("Qd1 Kg1", "Pd5 Pe6 Kg8"), arrows: ["d1d5"], options: ["Yes", "No"], answer: 1, fact: { goodTake: ["d1d5", false] }, say: "Question three. Your queen can take a pawn. Is that safe?", why: "The other pawn would take your queen. Always check if your move is safe." },
        ],
      },
      {
        id: "endgame", icon: "🌅", title: "The end of the game", about: "When few pieces are left, the king wakes up.", kind: "lesson",
        steps: [
          { t: "tell", fen: pos("Ph5 Kb2", "Kb6"), say: "When most pieces are gone, one pawn can win the game. Get it to the other side!" },
          { t: "move", want: ["h5h6"], show: true, reply: "b6c6", say: "Can the black king catch it? He is too far away, so run!", why: "He is running, but he is too slow." },
          { t: "move", want: ["h6h7"], reply: "c6d6", say: "Keep going!", why: "One more step." },
          { t: "move", want: ["h7h8q"], say: "And now?", why: "A new queen! Now you win with box, walk and kiss.", nope: "Pick the queen!" },
          { t: "tell", fen: pos("Ke1 Pe2", "Ke8"), arrows: ["e1e4"], say: "At the end of the game the king is a fighter. There are few pieces left to hurt him, so walk him to the middle." },
          { t: "move", fen: pos("Kd6 Pe6", "Ke8"), want: ["e6e7"], show: true, reply: "e8f7", say: "King and pawn are a team. Push!", why: "The black king has to step away." },
          { t: "move", want: ["d6d7"], reply: "f7f6", say: "Your king guards the last square. Which move helps the pawn?", why: "Now nobody can stop it.", nope: "Walk your king next to the pawn so he guards the square in front of it." },
          { t: "move", want: ["e7e8q"], say: "Finish the walk!", why: "The king helped, and the pawn became a queen. Teamwork!", nope: "Push the pawn, and pick the queen!" },
        ],
      },
      { id: "p-champion", icon: "🎯", title: "Practice: the champion test", about: "A mix of everything before the big game.", kind: "practice", skills: ["opening", "think", "free", "mate", "fork", "castle", "safe", "status"] },
      {
        id: "firstgame", icon: "♟️", title: "Your first real game", about: "Play a whole game with Olive helping you.", kind: "lesson",
        steps: [
          { t: "tell", fen: START_FEN, say: "{name}, you know everything you need for a real game! Remember: middle, wake up your pieces, castle. And keep your pieces safe." },
          { t: "tell", fen: START_FEN, say: "Sammy the snail will play black. I will sit next to you. Tap the light bulb any time for a hint. It is fine to win, and it is fine to lose. Every game makes you better." },
          { t: "play", fen: START_FEN, mode: "game", say: "White goes first. That is you! Good luck!", why: "You played a whole game of chess! I am so proud of you. Now you can play anybody." },
        ],
      },
    ],
  },
];

export const LESSONS: Lesson[] = UNITS.flatMap((u) => u.lessons);
export const lessonNumber = (id: string) => LESSONS.findIndex((l) => l.id === id) + 1;
export const lessonById = (id: string | null) => LESSONS.find((l) => l.id === id);
/** The lesson that teaches a skill. */
export const lessonFor = (skill: Skill) => LESSONS.find((l) => l.kind === "lesson" && l.skill === skill)!;
