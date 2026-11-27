const positions = {
  welcome: [0, 0],
  rest: [1, 0],
  think: [0, 1],
  celebrate: [1, 1]
};

export default function QuizMascot({ expression = 'welcome' }) {
  const [column, row] = positions[expression] || positions.welcome;
  return (
    <span aria-hidden="true" className="relative block h-20 w-20 shrink-0 overflow-hidden sm:h-24 sm:w-24">
      <img
        src="/mascot/diamond-quiz-owl-expressions-v1.png"
        alt=""
        width="160"
        height="160"
        className="absolute h-[200%] w-[200%] max-w-none object-fill"
        style={{ left: `${-column * 100}%`, top: `${-row * 100}%` }}
      />
    </span>
  );
}
