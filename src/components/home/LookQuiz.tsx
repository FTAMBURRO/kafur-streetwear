import { useEffect, useState } from "react";
import { messages, type Language } from "../../i18n";
import "./home.css";

export type QuizItem = {
  id: number;
  code: string;
  name: string;
  tagline: string;
  price: string;
  installment: string;
  color: string;
  image: string;
  alternate: string;
};

/**
 * TEST DE MIRADA: dos preguntas rápidas, cuatro resultados posibles.
 * Cada combinación de respuestas cae en una de las cuatro piezas.
 * A -> 0, B -> 1. [q1][q2]: OBSERVACIÓN, ERROR DIVINO, POSIMAGEN, TODOS MIRAN A LA NADA.
 */
const RESULT_MAP = [
  [0, 3],
  [2, 1],
];

export default function LookQuiz({
  language,
  items,
  onSelect,
}: {
  language: Language;
  items: QuizItem[];
  onSelect: (index: number) => void;
}) {
  const copy = messages[language].quiz;
  const [answers, setAnswers] = useState<number[]>([]);
  const step = answers.length; // 0, 1, 2 (resultado)
  const finished = step >= 2;
  const resultIndex = finished ? (RESULT_MAP[answers[0]]?.[answers[1]] ?? 0) : 0;
  const result = items[resultIndex];

  const choose = (option: number) => {
    if (finished) return;
    setAnswers((current) => [...current, option]);
  };

  const reset = () => setAnswers([]);

  useEffect(() => {
    if (!finished) return;
    // Pequeño scroll de cortesía si el resultado quedó fuera de vista.
    const node = document.querySelector(".kaf-quiz__result");
    if (node && typeof node.scrollIntoView === "function") {
      const rect = node.getBoundingClientRect();
      if (rect.top < 60 || rect.bottom > window.innerHeight) {
        node.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, [finished]);

  return (
    <section className="kaf-quiz" aria-labelledby="kaf-quiz-title">
      <div className="kaf-quiz__top">
        <span className="kaf-eyebrow">{copy.eyebrow}</span>
        <span className="kaf-eyebrow kaf-quiz__counter">
          {finished ? "02 / 02" : `0${step + 1} / 02`}
        </span>
      </div>

      <div className="kaf-quiz__body">
        {!finished ? (
          <div className="kaf-quiz__question" key={step}>
            <div className="kaf-quiz__intro">
              <h2 id="kaf-quiz-title">
                {copy.title} <em>{copy.emphasis}</em>
              </h2>
              <p>{copy.intro}</p>
            </div>
            <div className="kaf-quiz__ask">
              <span className="kaf-quiz__step">
                {copy.step} 0{step + 1} / 02
              </span>
              <h3>{step === 0 ? copy.q1 : copy.q2}</h3>
              <div className="kaf-quiz__options">
                <button type="button" onClick={() => choose(0)} data-cursor="ELEGIR">
                  <b>A</b>
                  <span>{step === 0 ? copy.q1a : copy.q2a}</span>
                  <i aria-hidden="true">↗</i>
                </button>
                <button type="button" onClick={() => choose(1)} data-cursor="ELEGIR">
                  <b>B</b>
                  <span>{step === 0 ? copy.q1b : copy.q2b}</span>
                  <i aria-hidden="true">↗</i>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="kaf-quiz__result" key="result">
            <figure className="kaf-quiz__result-media">
              <img src={result.image} alt={result.name} />
              <figcaption>{result.code} / DROP 001</figcaption>
            </figure>
            <div className="kaf-quiz__result-copy">
              <span className="kaf-eyebrow">{copy.resultLabel}</span>
              <h2 id="kaf-quiz-title">{result.name}</h2>
              <p className="kaf-quiz__tagline">{result.tagline}</p>
              <div className="kaf-quiz__price-row">
                <strong>{result.price}</strong>
                <span>{result.installment}</span>
              </div>
              <div className="kaf-quiz__result-actions">
                <button type="button" className="kaf-quiz__cta" onClick={() => onSelect(resultIndex)} data-cursor="COMPRAR">
                  {copy.cta} <span aria-hidden="true">↗</span>
                </button>
                <button type="button" className="kaf-quiz__retry" onClick={reset}>
                  {copy.retry} ↺
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="kaf-quiz__progress" aria-hidden="true">
        <span style={{ width: `${finished ? 100 : ((step + 1) / 3) * 100}%` }} />
      </div>
    </section>
  );
}
