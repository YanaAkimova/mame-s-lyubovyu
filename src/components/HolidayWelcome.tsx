import { PROJECT_AUTHOR_NAME } from "./ProjectAuthor";

export const HOLIDAY_HISTORY =
  "В России День матери официально учреждён в 1998 году. Его отмечают в последнее воскресенье ноября, чтобы поблагодарить мам за любовь и заботу.";

export const AUTHOR_HOLIDAY_GREETING =
  "Дорогие мамы, желаю вам здоровья, тепла и счастливых мгновений рядом с детьми! Пусть ваша любовь возвращается заботой и крепкими объятиями.";

export default function HolidayWelcome() {
  return (
    <div className="holiday-welcome" aria-label="О празднике и поздравление">
      <section className="holiday-note" aria-labelledby="holiday-history-title">
        <div className="holiday-note-heading">
          <h2 id="holiday-history-title">Немного истории</h2>
        </div>
        <p>{HOLIDAY_HISTORY}</p>
      </section>
      <section
        className="holiday-note holiday-greeting"
        aria-label={`Поздравление от автора: ${PROJECT_AUTHOR_NAME}`}
      >
        <div className="holiday-note-heading">
          <h2>С Днём матери!</h2>
          <span className="holiday-author-name" title="Автор проекта">
            {PROJECT_AUTHOR_NAME}
          </span>
        </div>
        <p>{AUTHOR_HOLIDAY_GREETING}</p>
      </section>
    </div>
  );
}
