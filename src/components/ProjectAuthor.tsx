import { motion } from "framer-motion";
import { DrawnHeart } from "./Poster";

export const PROJECT_AUTHOR_NAME = "Яна Акимова";

export const PROJECT_AUTHOR_MESSAGE = [
  "Я создала проект «Маме. С любовью.», чтобы каждому ребёнку было легче сказать маме самое главное: «Я тебя люблю».",
  "Мне хотелось, чтобы подарок ко Дню матери был не просто красивой открыткой, а личной историей. С любимыми фотографиями, общими воспоминаниями, детским голосом и словами от сердца.",
  "Для меня ценность этой мастерской в том, чтобы дети учились замечать заботу, говорить о своих чувствах и радовать близких. Технологии помогают с оформлением, но главным остаётся внимание ребёнка.",
  "Чтобы сделать подарок, откройте «Мастерскую»: выберите макет, загрузите фотографии, напишите пожелание и скачайте плакат в PDF формата А4. А во вкладке «Видеооткрытка» можно загрузить свой ролик, выбрать фрагмент, добавить поздравление и скачать готовое видео.",
  "Я хочу, чтобы такие подарки сближали семьи и напоминали: говорить о любви важно не только в праздник.",
];

export default function ProjectAuthor() {
  return (
    <motion.section
      id="about-project"
      className="author-note"
      aria-labelledby="project-story-title"
      tabIndex={-1}
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.5 }}
    >
      <div className="author-note-heading">
        <div className="eyebrow">
          <span /> ОТ АВТОРА ПРОЕКТА
        </div>
        <h2 id="project-story-title">
          Чтобы любовь
          <br />
          <em>стала подарком.</em>
        </h2>
        <DrawnHeart className="author-note-heart" />
      </div>
      <div className="author-note-copy">
        {PROJECT_AUTHOR_MESSAGE.map((paragraph, index) => (
          <p
            key={paragraph}
            className={
              index === 0
                ? "author-note-lead"
                : index === PROJECT_AUTHOR_MESSAGE.length - 1
                  ? "author-note-closing"
                  : undefined
            }
          >
            {paragraph}
          </p>
        ))}
        <div className="author-signature">
          <span>С теплом,</span>
          <strong>{PROJECT_AUTHOR_NAME}</strong>
          <small>Автор проекта «Маме. С любовью.»</small>
        </div>
      </div>
    </motion.section>
  );
}
