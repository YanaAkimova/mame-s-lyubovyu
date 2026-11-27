export default function ProjectSupport() {
  return (
    <figure className="project-support" aria-label="Поддержка проекта">
      <img
        className="project-support-logo"
        src={`${import.meta.env.BASE_URL}images/gymnasium-11-logo.jpg`}
        alt="Логотип гимназии № 11"
        width={96}
        height={96}
        loading="eager"
        fetchPriority="high"
      />
      <figcaption className="project-support-caption">
        <p className="project-support-label">Создано при поддержке</p>
        <p className="project-support-name">
          ГБОУ СО «Гимназия № 11 <span>(Базовая школа РАН)»</span>
        </p>
      </figcaption>
    </figure>
  );
}
