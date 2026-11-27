import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  Download,
  Expand,
  Flower2,
  Film,
  Heart,
  ImagePlus,
  Lightbulb,
  LoaderCircle,
  LockKeyhole,
  Menu,
  Plus,
  Printer,
  RotateCcw,
  School,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Trash2,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import {
  categories,
  applyTemplate,
  DESIGN_COMBINATIONS,
  getClassDesign,
  getTemplate,
  initialState,
  palettes,
  templates,
  wishes,
  wishCategories,
  safePhoto,
  isPhotoCropped,
  type Draft,
  type EditorState,
  type FontStyle,
  type Photo,
  type PhotoMode,
  type Template,
} from "./data";
import { DrawnHeart, Poster, PosterFrame } from "./components/Poster";
import Modal from "./components/Modal";
import VideoWorkshop from "./components/VideoWorkshop";
import ProjectAuthor, { PROJECT_AUTHOR_NAME } from "./components/ProjectAuthor";
import ProjectSupport from "./components/ProjectSupport";
import HolidayWelcome from "./components/HolidayWelcome";
import {
  renderPosterAssets,
  saveBlob,
  sharePosterImage,
  loadDrafts,
  persistDrafts,
  readPhoto,
  type PosterAssets,
} from "./lib";

type ModalName =
  | "how"
  | "wishes"
  | "class"
  | "library"
  | "save"
  | "preview"
  | "example"
  | "print"
  | "download"
  | null;
type Output = "pdf" | "print";

function App() {
  const [editor, setEditor] = useState<EditorState>(initialState);
  const [workspace, setWorkspace] = useState<"poster" | "video">("poster");
  const [videoBusy, setVideoBusy] = useState(false);
  const [step, setStep] = useState(1);
  const [category, setCategory] = useState("Все макеты");
  const [visibleCount, setVisibleCount] = useState(6);
  const [modal, setModal] = useState<ModalName>(null);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(
    null,
  );
  const [drafts, setDrafts] = useState<Draft[]>(loadDrafts);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("Для любимой мамы");
  const [saveAsNew, setSaveAsNew] = useState(false);
  const [deleteDraftId, setDeleteDraftId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [readyAssets, setReadyAssets] = useState<PosterAssets | null>(null);
  const [wishCategory, setWishCategory] = useState("Новые");
  const [wishOffset, setWishOffset] = useState(0);
  const [className, setClassName] = useState("3Б");
  const [studentNumber, setStudentNumber] = useState("1");
  const [mobileNav, setMobileNav] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadLock = useRef(false);
  const closeModal = useCallback(() => {
    setModal(null);
    setReadyAssets(null);
  }, []);
  const notify = useCallback(
    (text: string, error = false) => setToast({ text, error }),
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(
      () => setToast(null),
      toast.error ? 6500 : 4200,
    );
    return () => window.clearTimeout(timer);
  }, [toast]);

  const patch = (updates: Partial<EditorState>) =>
    setEditor((previous) => ({ ...previous, ...updates }));
  const filteredTemplates = templates.filter(
    (template) =>
      category === "Все макеты" ||
      (category === "Новинки"
        ? template.isNew
        : template.category === category),
  );
  const selectedPhoto =
    editor.photos.find((photo) => photo.id === selectedPhotoId) ||
    editor.photos[0];
  const selectedPhotoCropped = !!selectedPhoto && isPhotoCropped(selectedPhoto);
  const filteredWishes = wishes.filter(
    (wish) => wish.category === wishCategory,
  );
  const currentTemplate = getTemplate(editor.templateId);
  const classDesign = getClassDesign(className, Number(studentNumber) || 1);
  const classPreview = applyTemplate(
    editor,
    getTemplate(classDesign.templateId),
    classDesign,
  );

  function selectTemplate(template: Template) {
    setEditor((previous) => applyTemplate(previous, template));
  }

  function randomize() {
    const options = templates.filter(
      (template) => template.id !== editor.templateId,
    );
    const template = options[Math.floor(Math.random() * options.length)];
    setEditor((previous) =>
      applyTemplate(previous, template, {
        paletteId: palettes[Math.floor(Math.random() * palettes.length)].id,
      }),
    );
    setCategory(template.category);
    setVisibleCount(templates.length);
    setToast({ text: "Немного вдохновения! А теперь добавь что-то своё." });
  }

  function goToStep(next: number) {
    setWorkspace("poster");
    setStep(next);
    if (window.innerWidth < 760)
      document
        .getElementById("workshop")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openModal(name: ModalName) {
    if (videoBusy) {
      notify("Сначала дождись сохранения видео или отмени его.");
      return;
    }
    setMobileNav(false);
    setModal(name);
  }

  function showProjectStory() {
    if (videoBusy) {
      notify("Сначала дождись сохранения видео или отмени его.");
      return;
    }
    setMobileNav(false);
    window.requestAnimationFrame(() => {
      const section = document.getElementById("about-project");
      section?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
      section?.focus({ preventScroll: true });
    });
  }

  async function processFiles(files: FileList | File[]) {
    if (uploadLock.current) return;
    const remaining = 4 - editor.photos.length;
    if (remaining <= 0) {
      setToast({
        text: "На плакате может быть до 4 фотографий. Удали одну, чтобы добавить новую.",
        error: true,
      });
      return;
    }
    const selection = Array.from(files);
    if (!selection.length) return;
    uploadLock.current = true;
    setUploading(true);
    try {
      const results = await Promise.allSettled(
        selection.slice(0, remaining).map(readPhoto),
      );
      const photos = results.flatMap((result) =>
        result.status === "fulfilled" ? [safePhoto(result.value)] : [],
      );
      if (photos.length) {
        setEditor((previous) => ({
          ...previous,
          photos: [...previous.photos, ...photos].slice(0, 4),
          layout: "auto",
        }));
        setSelectedPhotoId(photos[0].id);
      }
      const failed = results.find((result) => result.status === "rejected");
      if (failed?.status === "rejected")
        setToast({ text: failed.reason.message, error: true });
      else if (selection.length > remaining)
        setToast({
          text: "Добавлены первые фотографии. На одном плакате помещается до 4 фото.",
        });
      else setToast({ text: "Вот теперь это твой особенный подарок!" });
    } finally {
      setUploading(false);
      uploadLock.current = false;
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function updatePhoto(id: string, updates: Partial<Photo>) {
    setEditor((previous) => ({
      ...previous,
      photos: previous.photos.map((photo) =>
        photo.id === id ? { ...photo, ...updates } : photo,
      ),
    }));
  }

  function changePhotoMode(mode: PhotoMode) {
    setEditor((previous) => ({
      ...previous,
      photoMode: mode,
      photos: previous.photos.map(safePhoto),
    }));
  }

  function removePhoto(id: string) {
    setEditor((previous) => ({
      ...previous,
      photos: previous.photos.filter((photo) => photo.id !== id),
      layout: "auto",
    }));
  }

  function openSave() {
    setDraftName(
      drafts.find((draft) => draft.id === activeDraftId)?.name ||
        "Для любимой мамы",
    );
    setSaveAsNew(false);
    setModal("save");
  }

  function saveDraft(event: FormEvent) {
    event.preventDefault();
    if (!draftName.trim()) return;
    if ((!activeDraftId || saveAsNew) && drafts.length >= 8) {
      setToast({
        text: "Уже сохранено 8 плакатов. Удали ненужный, чтобы освободить место.",
        error: true,
      });
      return;
    }
    const draft: Draft = {
      id: (!saveAsNew && activeDraftId) || crypto.randomUUID(),
      name: draftName.trim(),
      savedAt: new Date().toISOString(),
      state: structuredClone(editor),
    };
    const next = [draft, ...drafts.filter((item) => item.id !== draft.id)];
    try {
      persistDrafts(next);
      setDrafts(next);
      setActiveDraftId(draft.id);
      setModal(null);
      setToast({
        text: "Плакат сохранён в «Моих плакатах» на этом устройстве.",
      });
    } catch {
      setToast({
        text: "В браузере не хватило места. Удали старый плакат или скачай этот в PDF.",
        error: true,
      });
    }
  }

  function removeDraft(id: string) {
    const next = drafts.filter((draft) => draft.id !== id);
    try {
      persistDrafts(next);
      setDrafts(next);
      setDeleteDraftId(null);
      if (activeDraftId === id) setActiveDraftId(null);
      setToast({ text: "Сохранённый плакат удалён." });
    } catch {
      setToast({
        text: "Не получилось удалить плакат. Проверь доступ браузера к хранилищу.",
        error: true,
      });
    }
  }

  /** Готовит файлы; на телефоне сохранение запускается отдельным касанием. */
  async function performOutput(output: Output) {
    if (output === "print") {
      setModal("print");
      return;
    }
    setModal(null);
    const node = document.getElementById("export-poster");
    if (!node || exporting) return;
    setReadyAssets(null);
    setExporting(true);
    try {
      const assets = await renderPosterAssets(node);
      if (window.matchMedia("(pointer: coarse), (max-width: 820px)").matches) {
        // Новое касание сохраняет файл без пустого окна и без потери активации.
        setReadyAssets(assets);
        setModal("download");
        return;
      }
      saveBlob(assets.pdfBlob, assets.pdfName);
      const share = await sharePosterImage(assets);
      if (share === "shared") {
        setToast({
          text: "Готово! PDF скачан, а плакат сохранился в фотопленку.",
        });
      } else if (share === "failed") {
        saveBlob(assets.imageBlob, assets.imageName);
        setToast({
          text: "PDF скачан. Фотопленка не открылась, поэтому плакат сохранён картинкой.",
        });
      } else if (share === "cancelled") {
        setToast({ text: "PDF скачан. Распечатай его на А4 и подари маме." });
      } else {
        setToast({
          text: "PDF скачан! Файл лежит в загрузках. Распечатай его на А4.",
        });
      }
    } catch (error) {
      console.error("Poster export failed:", error);
      setToast({
        text: "Не получилось скачать PDF. Попробуй ещё раз или воспользуйся кнопкой «Печать».",
        error: true,
      });
    } finally {
      setExporting(false);
    }
  }

  function requestOutput(output: Output) {
    void performOutput(output);
  }

  async function printPoster() {
    await document.fonts.ready;
    const images =
      document.querySelectorAll<HTMLImageElement>("#print-area img");
    await Promise.all(
      Array.from(images).map((image) => image.decode().catch(() => undefined)),
    );
    window.print();
  }

  function applyClassDesign(event: FormEvent) {
    event.preventDefault();
    const number = Number(studentNumber);
    if (
      !Number.isInteger(number) ||
      number < 1 ||
      number > DESIGN_COMBINATIONS ||
      !className.trim()
    )
      return;
    const design = getClassDesign(className, number);
    setEditor((previous) =>
      applyTemplate(previous, getTemplate(design.templateId), design),
    );
    setCategory("Все макеты");
    setWorkspace("poster");
    setVisibleCount(templates.length);
    setStep(1);
    setModal(null);
    setToast({
      text: `Твой вариант для класса ${className.trim()} готов. Добавь фото и пожелания!`,
    });
  }

  function useWish(text: string) {
    patch({ wish: text, customWish: true });
    setStep(3);
    setModal(null);
    setToast({
      text: "Тёплые слова уже на плакате. Можешь добавить что-то от себя.",
    });
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <header className="site-header">
          <div className="header-inner">
            <button
              className="brand"
              aria-label="Маме. На главную мастерской"
              disabled={videoBusy}
              onClick={() => {
                setWorkspace("poster");
                setStep(1);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              <DrawnHeart className="brand-heart" />
              <span>
                маме<span className="brand-dot">.</span>
              </span>
            </button>
            <nav className="desktop-nav" aria-label="Основная навигация">
              <button
                className="nav-active"
                onClick={() =>
                  document
                    .getElementById("studio")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
              >
                Мастерская
              </button>
              <button onClick={() => openModal("how")}>Как это работает</button>
              <button onClick={() => openModal("class")}>
                Для всего класса
              </button>
              <button onClick={showProjectStory} disabled={videoBusy}>
                О проекте
              </button>
            </nav>
            <div className="header-actions">
              <button
                className="saved-button"
                onClick={() => openModal("library")}
              >
                <Bookmark size={17} strokeWidth={1.7} />
                <span>Мои плакаты</span>
                {drafts.length > 0 && (
                  <span className="saved-count">{drafts.length}</span>
                )}
              </button>
              <button
                className="icon-button mobile-menu"
                aria-label="Открыть меню"
                aria-expanded={mobileNav}
                onClick={() => setMobileNav(!mobileNav)}
              >
                {mobileNav ? <X size={23} /> : <Menu size={23} />}
              </button>
            </div>
          </div>
          {mobileNav && (
            <nav className="mobile-nav" aria-label="Мобильная навигация">
              <button
                onClick={() => {
                  setMobileNav(false);
                  goToStep(1);
                }}
              >
                Мастерская
              </button>
              <button onClick={() => openModal("how")}>Как это работает</button>
              <button onClick={() => openModal("class")}>
                Для всего класса
              </button>
              <button onClick={showProjectStory} disabled={videoBusy}>
                О проекте
              </button>
            </nav>
          )}
        </header>

        <main className="main-container">
          <motion.section
            className="intro"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65 }}
          >
            <div className="intro-copy">
              <div className="eyebrow">
                <span /> КОЛЛЕКЦИЯ · {templates.length} МАКЕТОВ
              </div>
              <h1>
                Маме. <span>С любовью.</span>
                <svg
                  className="title-spark"
                  viewBox="0 0 46 48"
                  aria-hidden="true"
                >
                  <path
                    d="M23 3L20 15M39 15L29 21M39 32L28 30"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>
              </h1>
              <p>
                Фотографии, тёплые слова и живые моменты. Для самой любимой.
              </p>
            </div>
            <ProjectSupport />
          </motion.section>

          <HolidayWelcome />

          <div
            id="studio"
            className="workspace-tabs"
            role="tablist"
            aria-label="Вид подарка"
          >
            <button
              id="poster-mode-tab"
              role="tab"
              aria-selected={workspace === "poster"}
              aria-controls="workshop"
              className={workspace === "poster" ? "selected" : ""}
              disabled={videoBusy}
              onClick={() => setWorkspace("poster")}
            >
              <Printer size={17} strokeWidth={1.5} /> Плакат А4
            </button>
            <button
              id="video-mode-tab"
              role="tab"
              aria-selected={workspace === "video"}
              aria-controls="video-workshop"
              className={workspace === "video" ? "selected" : ""}
              disabled={videoBusy}
              onClick={() => setWorkspace("video")}
            >
              <Film size={17} strokeWidth={1.5} /> Видеооткрытка{" "}
              <small>НОВОЕ</small>
            </button>
          </div>

          <div
            id="workshop"
            className="workshop studio-panel"
            role="tabpanel"
            aria-labelledby="poster-mode-tab"
            hidden={workspace !== "poster"}
          >
            <section className="editor-panel" aria-label="Редактор плаката">
              <div className="stepper" aria-label="Этапы создания плаката">
                {["Дизайн", "Фотографии", "Пожелания"].map((label, index) => (
                  <button
                    key={label}
                    className={`step-button ${step === index + 1 ? "is-active" : ""} ${step > index + 1 ? "is-complete" : ""}`}
                    aria-current={step === index + 1 ? "step" : undefined}
                    onClick={() => goToStep(index + 1)}
                  >
                    <span className="step-number">
                      {step > index + 1 ? <Check size={14} /> : index + 1}
                    </span>
                    <span>{label}</span>
                    {index < 2 && <span className="step-line" />}
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait" initial={false}>
                {step === 1 && (
                  <motion.div
                    key="design"
                    className="step-content"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className="step-heading">
                      <div>
                        <h2>
                          {category === "Новинки"
                            ? "Новые истории любви"
                            : "Красота в самом главном"}
                        </h2>
                        <p>
                          {category === "Новинки"
                            ? "Ещё 10 премиальных макетов. И 10 новых тёплых пожеланий."
                            : "Твой снимок целиком. В любом из 25 премиальных макетов."}
                        </p>
                      </div>
                      <button
                        className="shuffle-button"
                        onClick={randomize}
                        title="Подобрать случайный дизайн"
                      >
                        <Shuffle size={17} />
                        <span>Удиви меня</span>
                      </button>
                    </div>
                    <div
                      className="category-tabs"
                      role="tablist"
                      aria-label="Категории дизайнов"
                    >
                      {categories.map((item) => (
                        <button
                          key={item}
                          role="tab"
                          aria-selected={category === item}
                          className={category === item ? "selected" : ""}
                          onClick={() => {
                            setCategory(item);
                            setVisibleCount(6);
                          }}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                    <motion.div
                      key={category}
                      className="template-grid"
                      initial={{ opacity: 0.5 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.3 }}
                    >
                      {filteredTemplates
                        .slice(0, visibleCount)
                        .map((template, index) => (
                          <motion.button
                            key={template.id}
                            className={`template-option ${editor.templateId === template.id ? "selected" : ""}`}
                            aria-label={`Выбрать дизайн «${template.name}»`}
                            title={template.detail}
                            aria-pressed={editor.templateId === template.id}
                            onClick={() => selectTemplate(template)}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              delay: Math.min(index, 5) * 0.035,
                              duration: 0.25,
                            }}
                          >
                            <div
                              className={`template-thumbnail thumb-${template.motif}`}
                            >
                              <PosterFrame
                                state={applyTemplate(
                                  {
                                    ...initialState,
                                    photos: editor.photos.slice(0, 4),
                                    photoMode: editor.photoMode,
                                  },
                                  template,
                                )}
                              />
                              {editor.templateId === template.id && (
                                <span className="template-check">
                                  <Check size={14} strokeWidth={2.5} />
                                </span>
                              )}
                            </div>
                            <span className="template-name">
                              <span className="template-index">
                                {String(
                                  templates.indexOf(template) + 1,
                                ).padStart(2, "0")}
                              </span>
                              {template.name}
                            </span>
                            <span className="template-detail">
                              {template.photoSlots > 1
                                ? `${template.photoSlots} фото · Коллаж`
                                : template.subject === "portrait"
                                  ? "Крупный портрет"
                                  : "Мама + ребёнок"}
                            </span>
                          </motion.button>
                        ))}
                    </motion.div>
                    {filteredTemplates.length > 6 && (
                      <button
                        className="more-designs"
                        onClick={() =>
                          setVisibleCount(
                            visibleCount >= filteredTemplates.length
                              ? 6
                              : filteredTemplates.length,
                          )
                        }
                      >
                        {visibleCount >= filteredTemplates.length
                          ? "Показать меньше"
                          : `Ещё ${filteredTemplates.length - visibleCount} ${filteredTemplates.length - visibleCount === 1 ? "макет" : filteredTemplates.length - visibleCount < 5 ? "макета" : "макетов"}`}
                        <ChevronDown
                          size={16}
                          className={
                            visibleCount >= filteredTemplates.length
                              ? "rotated"
                              : ""
                          }
                        />
                      </button>
                    )}
                    <div className="palette-row">
                      <div>
                        <h3>Оттенок твоего подарка</h3>
                        <p>Шесть сдержанных, благородных палитр</p>
                      </div>
                      <div
                        className="palette-options"
                        aria-label="Цвет плаката"
                      >
                        {palettes.map((palette) => (
                          <button
                            key={palette.id}
                            style={{ backgroundColor: palette.swatch }}
                            title={palette.name}
                            aria-label={palette.name}
                            aria-pressed={editor.paletteId === palette.id}
                            className={`color-swatch ${editor.paletteId === palette.id ? "selected" : ""}`}
                            onClick={() => patch({ paletteId: palette.id })}
                          >
                            {editor.paletteId === palette.id && (
                              <Check size={16} strokeWidth={2.5} />
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="step-bottom">
                      <span className="step-hint">
                        <Sparkles size={15} /> В каждом макете своё поздравление
                      </span>
                      <button
                        className="primary-button next-button"
                        onClick={() => goToStep(2)}
                      >
                        Добавить фотографии <ArrowRight size={17} />
                      </button>
                    </div>
                  </motion.div>
                )}

                {step === 2 && (
                  <motion.div
                    key="photos"
                    className="step-content"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className="step-heading">
                      <div>
                        <h2>Главное на плакате: вы</h2>
                        <p>Сохраним каждый край снимка и все ваши улыбки.</p>
                      </div>
                    </div>
                    <div
                      className="photo-mode-options"
                      role="radiogroup"
                      aria-label="Кто на фотографии"
                    >
                      <button
                        role="radio"
                        aria-checked={editor.photoMode === "portrait"}
                        className={
                          editor.photoMode === "portrait" ? "selected" : ""
                        }
                        onClick={() => changePhotoMode("portrait")}
                      >
                        <UserRound size={22} strokeWidth={1.3} />
                        <span>
                          <strong>Портрет мамы</strong>
                          <small>Всё внимание ей, фото целиком</small>
                        </span>
                      </button>
                      <button
                        role="radio"
                        aria-checked={editor.photoMode === "together"}
                        className={
                          editor.photoMode === "together" ? "selected" : ""
                        }
                        onClick={() => changePhotoMode("together")}
                      >
                        <UsersRound size={22} strokeWidth={1.3} />
                        <span>
                          <strong>Мама + ребёнок</strong>
                          <small>Ваше общее фото целиком</small>
                        </span>
                      </button>
                    </div>
                    <input
                      ref={fileInput}
                      className="sr-only"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={(event) => {
                        if (event.target.files)
                          void processFiles(event.target.files);
                      }}
                      aria-label="Загрузить фотографии мамы"
                    />
                    <button
                      className={`upload-area ${dragging ? "is-dragging" : ""}`}
                      disabled={uploading || editor.photos.length >= 4}
                      onClick={() => fileInput.current?.click()}
                      onDragOver={(event) => {
                        event.preventDefault();
                        setDragging(true);
                      }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={(event) => {
                        event.preventDefault();
                        setDragging(false);
                        void processFiles(event.dataTransfer.files);
                      }}
                    >
                      {uploading ? (
                        <LoaderCircle size={35} className="spin" />
                      ) : (
                        <ImagePlus size={35} strokeWidth={1.3} />
                      )}
                      <strong>
                        {uploading
                          ? "Добавляем воспоминания..."
                          : editor.photos.length >= 4
                            ? "Все 4 фотографии добавлены"
                            : "Выбрать фотографии"}
                      </strong>
                      <span>
                        {editor.photos.length >= 4
                          ? "Можно удалить фото и выбрать другое"
                          : "или перетащи их сюда"}
                      </span>
                      <small>JPG, PNG, WebP · до 15 МБ · от 1 до 4 фото</small>
                    </button>
                    <p className="privacy-note">
                      <LockKeyhole size={13} /> Фотографии не покидают твоё
                      устройство.
                    </p>
                    <div className="safe-photo-note">
                      <ShieldCheck size={17} />
                      <span>
                        Бережный режим включён по умолчанию: снимок сохраняет
                        пропорции и все края. Свободное место становится
                        паспарту в цвет плаката. При смене макета фото снова
                        помещается целиком.
                      </span>
                    </div>
                    {editor.photos.length > 0 && (
                      <>
                        <div className="photo-list">
                          {editor.photos.map((photo, index) => (
                            <div
                              key={photo.id}
                              className={`photo-item ${selectedPhoto?.id === photo.id ? "selected" : ""}`}
                            >
                              <button
                                className="photo-select"
                                onClick={() => setSelectedPhotoId(photo.id)}
                                aria-label={`Настроить фото ${index + 1}: ${photo.name}`}
                              >
                                <img
                                  src={photo.src}
                                  alt={`Загруженное фото ${index + 1}`}
                                />
                                <span>
                                  {index === 0
                                    ? "Главное фото"
                                    : `Фото ${index + 1}`}
                                </span>
                              </button>
                              <button
                                className="remove-photo"
                                aria-label={`Удалить фото ${index + 1}`}
                                onClick={() => removePhoto(photo.id)}
                              >
                                <X size={14} />
                              </button>
                            </div>
                          ))}
                        </div>
                        {selectedPhoto && (
                          <div className="photo-settings">
                            <div className="small-section-heading">
                              <h3>Пусть всё попадёт в кадр</h3>
                              <button
                                className="text-button"
                                onClick={() =>
                                  updatePhoto(selectedPhoto.id, {
                                    ...safePhoto(selectedPhoto),
                                  })
                                }
                              >
                                <RotateCcw size={13} /> Сбросить
                              </button>
                            </div>
                            <div
                              className="segmented-control photo-fit-options"
                              aria-label="Как поместить фотографию"
                            >
                              {(
                                [
                                  { value: "contain", label: "Фото целиком" },
                                  { value: "cover", label: "Ручная обрезка" },
                                ] as const
                              ).map((option) => (
                                <button
                                  key={option.value}
                                  aria-pressed={
                                    (selectedPhotoCropped
                                      ? "cover"
                                      : "contain") === option.value
                                  }
                                  className={
                                    (selectedPhotoCropped
                                      ? "cover"
                                      : "contain") === option.value
                                      ? "selected"
                                      : ""
                                  }
                                  onClick={() => {
                                    if (option.value === "cover") {
                                      updatePhoto(selectedPhoto.id, {
                                        ...selectedPhoto,
                                        fit: "cover",
                                        cropConfirmed: true,
                                        x: 50,
                                        y: 50,
                                        zoom: 1,
                                      });
                                      return;
                                    }
                                    updatePhoto(
                                      selectedPhoto.id,
                                      safePhoto(selectedPhoto),
                                    );
                                  }}
                                >
                                  {option.label}
                                </button>
                              ))}
                            </div>
                            <p
                              className={`fit-hint ${selectedPhotoCropped ? "crop-warning" : ""}`}
                            >
                              {selectedPhotoCropped
                                ? "Ручная обрезка включена по твоему выбору. Часть снимка может оказаться за рамкой. «Фото целиком» вернёт все края."
                                : "Ничего не обрезается и не растягивается. Даже в овальных и арочных макетах исходное фото остаётся прямоугольным и видимым целиком."}
                            </p>
                            <div
                              className="manual-crop-controls"
                              hidden={!selectedPhotoCropped}
                            >
                              <label className="range-control">
                                <span>Приблизить</span>
                                <input
                                  type="range"
                                  min="1"
                                  max="2.5"
                                  step="0.05"
                                  value={selectedPhoto.zoom}
                                  onChange={(event) =>
                                    updatePhoto(selectedPhoto.id, {
                                      zoom: Number(event.target.value),
                                    })
                                  }
                                />
                                <span>
                                  {Math.round(selectedPhoto.zoom * 100)}%
                                </span>
                              </label>
                              <label className="range-control">
                                <span>Влево / вправо</span>
                                <input
                                  type="range"
                                  min="0"
                                  max="100"
                                  value={selectedPhoto.x}
                                  onChange={(event) =>
                                    updatePhoto(selectedPhoto.id, {
                                      x: Number(event.target.value),
                                    })
                                  }
                                />
                                <span>{selectedPhoto.x}%</span>
                              </label>
                              <label className="range-control">
                                <span>Вверх / вниз</span>
                                <input
                                  type="range"
                                  min="0"
                                  max="100"
                                  value={selectedPhoto.y}
                                  onChange={(event) =>
                                    updatePhoto(selectedPhoto.id, {
                                      y: Number(event.target.value),
                                    })
                                  }
                                />
                                <span>{selectedPhoto.y}%</span>
                              </label>
                            </div>
                            {selectedPhoto.id !== editor.photos[0]?.id && (
                              <button
                                className="text-button make-primary"
                                onClick={() =>
                                  patch({
                                    photos: [
                                      selectedPhoto,
                                      ...editor.photos.filter(
                                        (photo) =>
                                          photo.id !== selectedPhoto.id,
                                      ),
                                    ],
                                  })
                                }
                              >
                                Сделать главным фото <ArrowRight size={13} />
                              </button>
                            )}
                          </div>
                        )}
                        {editor.photos.length > 1 && (
                          <div className="layout-options">
                            <h3>Как расположим фотографии?</h3>
                            <div className="segmented-control">
                              {(
                                [
                                  { value: "auto", label: "Все вместе" },
                                  { value: "single", label: "Главное фото" },
                                  { value: "duo", label: "Первые два" },
                                ] as const
                              ).map((option) => (
                                <button
                                  key={option.value}
                                  className={
                                    editor.layout === option.value
                                      ? "selected"
                                      : ""
                                  }
                                  onClick={() =>
                                    setEditor((previous) => ({
                                      ...previous,
                                      layout: option.value,
                                      photos: previous.photos.map(safePhoto),
                                    }))
                                  }
                                >
                                  {option.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                    {!editor.photos.length && (
                      <div className="gentle-tip">
                        <Lightbulb size={20} strokeWidth={1.5} />
                        <div>
                          <strong>Маленькая подсказка</strong>
                          <p>
                            Подойдёт вертикальный, горизонтальный или квадратный
                            снимок: мы впишем его целиком. Для печати лучше
                            выбрать чёткое фото. Два отдельных портрета можно
                            объединить в макете «Ты и я».
                          </p>
                        </div>
                      </div>
                    )}
                    <div className="step-bottom">
                      <button
                        className="back-button"
                        onClick={() => goToStep(1)}
                      >
                        <ArrowLeft size={16} /> К дизайну
                      </button>
                      <button
                        className="primary-button next-button"
                        onClick={() => goToStep(3)}
                      >
                        Тёплые слова <ArrowRight size={17} />
                      </button>
                    </div>
                  </motion.div>
                )}

                {step === 3 && (
                  <motion.div
                    key="wishes"
                    className="step-content"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className="step-heading">
                      <div>
                        <h2>Теперь самое главное</h2>
                        <p>Слова, от которых маме станет тепло.</p>
                      </div>
                      <Heart
                        size={24}
                        className="heading-heart"
                        strokeWidth={1.3}
                      />
                    </div>
                    <div className="template-message-note">
                      <span>
                        Поздравление к макету «{currentTemplate.name}»
                      </span>
                      <button
                        className="text-button"
                        onClick={() =>
                          patch({
                            greeting: currentTemplate.greeting,
                            wish: currentTemplate.wish,
                            customGreeting: false,
                            customWish: false,
                          })
                        }
                      >
                        <RotateCcw size={13} /> Вернуть текст макета
                      </button>
                    </div>
                    <div className="text-fields">
                      <label className="field-label">
                        Обращение к маме{" "}
                        <span>{editor.greeting.length}/70</span>
                        <textarea
                          rows={2}
                          maxLength={70}
                          value={editor.greeting}
                          onChange={(event) =>
                            patch({
                              greeting: event.target.value,
                              customGreeting: true,
                            })
                          }
                          placeholder="Мамочка, я тебя люблю!"
                        />
                      </label>
                      <label className="field-label">
                        Твои пожелания <span>{editor.wish.length}/220</span>
                        <textarea
                          className="wish-input"
                          rows={4}
                          maxLength={220}
                          value={editor.wish}
                          onChange={(event) =>
                            patch({
                              wish: event.target.value,
                              customWish: true,
                            })
                          }
                          placeholder="Напиши, за что ты любишь маму..."
                        />
                      </label>
                      <label className="field-label">
                        От кого этот подарок{" "}
                        <span>{editor.signature.length}/48</span>
                        <input
                          maxLength={48}
                          value={editor.signature}
                          onChange={(event) =>
                            patch({ signature: event.target.value })
                          }
                          placeholder="С любовью, твоя Маша"
                        />
                      </label>
                    </div>
                    <div className="font-picker">
                      <h3>Почерк твоего подарка</h3>
                      <div className="font-options">
                        {(
                          [
                            { value: "serif", label: "Классика" },
                            { value: "hand", label: "От руки" },
                            { value: "sans", label: "Модерн" },
                          ] as { value: FontStyle; label: string }[]
                        ).map((font) => (
                          <button
                            key={font.value}
                            className={`font-choice font-choice-${font.value} ${editor.font === font.value ? "selected" : ""}`}
                            onClick={() => patch({ font: font.value })}
                            aria-pressed={editor.font === font.value}
                          >
                            <span>Маме</span>
                            <small>{font.label}</small>
                            {editor.font === font.value && <Check size={13} />}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="wish-inspiration">
                      <div className="small-section-heading">
                        <h3>
                          <Sparkles size={15} /> Немного вдохновения
                        </h3>
                        <button
                          className="text-button"
                          onClick={() => openModal("wishes")}
                        >
                          Все пожелания <ArrowRight size={14} />
                        </button>
                      </div>
                      <button
                        className="inline-wish"
                        onClick={() =>
                          patch({
                            wish: filteredWishes[
                              wishOffset % filteredWishes.length
                            ].text,
                            customWish: true,
                          })
                        }
                      >
                        <span>
                          {
                            filteredWishes[wishOffset % filteredWishes.length]
                              .text
                          }
                        </span>
                        <Plus size={19} />
                      </button>
                      <button
                        className="text-button another-wish"
                        onClick={() => setWishOffset(wishOffset + 1)}
                      >
                        <Shuffle size={13} /> Другое пожелание
                      </button>
                    </div>
                    <div className="step-bottom">
                      <button
                        className="back-button"
                        onClick={() => goToStep(2)}
                      >
                        <ArrowLeft size={16} /> К фотографиям
                      </button>
                      <button
                        className="primary-button next-button"
                        onClick={() => requestOutput("pdf")}
                        disabled={exporting}
                      >
                        {exporting ? (
                          <LoaderCircle className="spin" size={17} />
                        ) : (
                          <Download size={17} />
                        )}
                        {exporting ? "Готовим подарок..." : "Мой подарок готов"}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            <motion.aside
              className="preview-column"
              aria-label="Предпросмотр плаката"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.15 }}
            >
              <div className="preview-board">
                <div className="preview-toolbar">
                  <span>
                    <span className="live-dot" /> Твой будущий подарок
                  </span>
                  <span className="paper-format">
                    А4 <span>210 × 297 мм</span>
                  </span>
                </div>
                <div className="paper-stage">
                  <motion.div
                    className="main-paper"
                    initial={{ rotate: -2, opacity: 0, scale: 0.96 }}
                    animate={{ rotate: 0, opacity: 1, scale: 1 }}
                    transition={{ duration: 0.8, delay: 0.3 }}
                  >
                    <PosterFrame
                      state={editor}
                      interactive={workspace === "poster" && !exporting}
                      onPhotoChange={(photoId, next) =>
                        updatePhoto(photoId, next)
                      }
                    />
                  </motion.div>
                </div>
                <div className="preview-bottom">
                  <button
                    className="preview-zoom"
                    onClick={() => openModal("preview")}
                  >
                    <Expand size={14} /> Посмотреть поближе
                  </button>
                  <button
                    className="save-icon"
                    title="Сохранить плакат на этом устройстве"
                    aria-label="Сохранить плакат"
                    onClick={openSave}
                  >
                    <Bookmark
                      size={17}
                      fill={activeDraftId ? "currentColor" : "none"}
                      strokeWidth={1.5}
                    />
                  </button>
                </div>
              </div>
              <div className="preview-caption">
                {editor.photos.length ? (
                  <>
                    <Check size={13} /> {currentTemplate.name}. И немного твоей
                    любви.
                  </>
                ) : (
                  <>
                    <ImagePlus size={13} /> Пока здесь фото для примера. Скоро
                    будет твоё!
                  </>
                )}
              </div>
              <div className="export-buttons">
                <button
                  className="primary-button download-button"
                  onClick={() => requestOutput("pdf")}
                  disabled={exporting}
                >
                  {exporting ? (
                    <LoaderCircle className="spin" size={19} />
                  ) : (
                    <Download size={19} />
                  )}
                  {exporting ? "Готовим твой PDF..." : "Скачать PDF"}
                </button>
                <button
                  className="secondary-button print-button"
                  onClick={() => requestOutput("print")}
                  disabled={exporting}
                >
                  <Printer size={19} strokeWidth={1.7} /> Печать
                </button>
              </div>
              <p className="print-note">
                Готово для печати на обычном листе А4
              </p>
              <button
                className="inspiration-link"
                onClick={() => openModal("wishes")}
              >
                <Lightbulb size={16} /> Не знаешь, что написать?{" "}
                <span>
                  Есть идеи <ArrowRight size={13} />
                </span>
              </button>
            </motion.aside>
          </div>

          <div
            id="video-workshop"
            className="studio-panel"
            role="tabpanel"
            aria-labelledby="video-mode-tab"
            hidden={workspace !== "video"}
          >
            <VideoWorkshop
              active={workspace === "video"}
              sourceText={{
                greeting: editor.greeting,
                wish: editor.wish,
                signature: editor.signature,
              }}
              onBusyChange={setVideoBusy}
              onNotify={notify}
            />
          </div>

          <section className="class-invitation">
            <div className="class-flower">
              <Flower2 size={42} strokeWidth={1} />
              <span />
              <span />
            </div>
            <div>
              <h2>Один класс. Столько разных историй любви.</h2>
              <p>
                {templates.length} премиальных макетов, любимые цвета и свои
                слова. У каждой мамы будет особенный подарок.
              </p>
            </div>
            <button onClick={() => openModal("class")}>
              Творим всем классом <ArrowRight size={17} />
            </button>
          </section>
          <ProjectAuthor />
        </main>

        <footer className="site-footer">
          <div className="footer-author">
            <span>Автор проекта</span>
            <button
              onClick={showProjectStory}
              disabled={videoBusy}
              aria-label={`Об авторе проекта: ${PROJECT_AUTHOR_NAME}`}
            >
              {PROJECT_AUTHOR_NAME}
              <ArrowRight size={13} />
            </button>
          </div>
          <span>
            <LockKeyhole size={12} /> Без регистрации. Фото и видео только у
            тебя.
          </span>
          <button onClick={() => openModal("how")}>Нужна помощь?</button>
        </footer>

        <AnimatePresence>
          {toast && (
            <motion.div
              className={`toast ${toast.error ? "toast-error" : ""}`}
              role={toast.error ? "alert" : "status"}
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
            >
              <span className="toast-symbol">
                {toast.error ? <Lightbulb size={19} /> : <Check size={19} />}
              </span>
              <span>{toast.text}</span>
              <button
                className="icon-button"
                onClick={() => setToast(null)}
                aria-label="Закрыть уведомление"
              >
                <X size={16} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {modal === "how" && (
            <Modal title="Подарок начинается с тебя" onClose={closeModal}>
              <p className="modal-intro">
                Здесь не нужно уметь рисовать. Достаточно любить маму.
              </p>
              <div className="how-steps">
                {[
                  {
                    title: "Поймай настроение",
                    text: `Выбери один из ${templates.length} премиальных макетов: крупный портрет, общее фото или коллаж. Добавь любимый цвет.`,
                  },
                  {
                    title: "Добавь ваши фотографии",
                    text: "Загрузи от 1 до 4 фото. Все снимки автоматически помещаются целиком, без обрезки и искажения. Паспарту заполнит свободное место.",
                  },
                  {
                    title: "Скажи самое важное",
                    text: "Напиши свои пожелания или выбери готовые. Не забудь подписать подарок!",
                  },
                  {
                    title: "Распечатай и обними",
                    text: "Скачай PDF или нажми «Печать». Выбери бумагу А4, масштаб 100% и отключи колонтитулы.",
                  },
                  {
                    title: "А можно подарить видео",
                    text: "Переключись на «Видеооткрытку», добавь MP4, WebM или поддерживаемый MOV, выбери формат и фрагмент до минуты. Скачай готовую открытку со звуком и пожеланием. Во время сохранения не переключай вкладку.",
                  },
                ].map((item, index) => (
                  <div key={item.title} className="how-step">
                    <span>{index + 1}</span>
                    <div>
                      <h3>{item.title}</h3>
                      <p>{item.text}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="modal-note">
                <LockKeyhole size={17} />
                <p>
                  Мы не отправляем фото и видео на сервер. Плакаты можно
                  сохранить в этом браузере. Видео хранится только в текущей
                  вкладке: скачай его перед закрытием.
                </p>
              </div>
              <button
                className="primary-button full-button"
                onClick={closeModal}
              >
                Давай творить <ArrowRight size={17} />
              </button>
            </Modal>
          )}

          {modal === "wishes" && (
            <Modal title="Слова, которые согревают" onClose={closeModal} wide>
              <p className="modal-intro">
                Выбери пожелание и добавь что-то от себя. Самые лучшие слова
                всегда искренние.
              </p>
              <div
                className="category-tabs wish-tabs"
                role="tablist"
                aria-label="Виды пожеланий"
              >
                {wishCategories.map((item) => (
                  <button
                    key={item}
                    role="tab"
                    aria-selected={wishCategory === item}
                    className={wishCategory === item ? "selected" : ""}
                    onClick={() => {
                      setWishCategory(item);
                      setWishOffset(0);
                    }}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <div className="wishes-grid">
                {filteredWishes.map((wish) => (
                  <button
                    key={wish.text}
                    className={`wish-option ${editor.wish === wish.text ? "selected" : ""}`}
                    onClick={() => useWish(wish.text)}
                  >
                    <span>{wish.text}</span>
                    <small>
                      {editor.wish === wish.text ? (
                        <>
                          <Check size={13} /> Сейчас на плакате
                        </>
                      ) : (
                        <>
                          На мой плакат <ArrowRight size={13} />
                        </>
                      )}
                    </small>
                  </button>
                ))}
              </div>
            </Modal>
          )}

          {modal === "class" && (
            <Modal title="У каждого свой подарок" onClose={closeModal}>
              <div className="modal-kicker">
                <School size={17} /> ТВОРИМ ВСЕМ КЛАССОМ
              </div>
              <p className="modal-intro">
                Один класс, разные номера учеников: каждому достанется своё
                сочетание дизайна, цвета и шрифта.
              </p>
              <form onSubmit={applyClassDesign}>
                <div className="class-form-fields">
                  <label className="field-label">
                    Твой класс
                    <input
                      value={className}
                      maxLength={12}
                      required
                      onChange={(event) => setClassName(event.target.value)}
                      placeholder="Например, 3Б"
                    />
                  </label>
                  <label className="field-label">
                    Твой номер в списке
                    <input
                      type="number"
                      min="1"
                      max={DESIGN_COMBINATIONS}
                      step="1"
                      value={studentNumber}
                      required
                      onChange={(event) => setStudentNumber(event.target.value)}
                    />
                  </label>
                </div>
                <div className="class-design-preview">
                  <PosterFrame state={classPreview} />
                  <div>
                    <span className="eyebrow">ТВОЁ СОЧЕТАНИЕ</span>
                    <h3>
                      Только твой
                      <br />
                      особенный подарок
                    </h3>
                    <p>
                      {DESIGN_COMBINATIONS} сочетаний.
                      <br />
                      Ещё больше личных историй.
                    </p>
                  </div>
                </div>
                <p className="form-help">
                  Договоритесь писать название класса одинаково и выбирать
                  разные номера от 1 до {DESIGN_COMBINATIONS}. Если потом менять
                  дизайн вручную, сочетания могут повториться.
                </p>
                <p className="form-help">
                  Для всей гимназии используйте один общий код вместо класса и
                  сквозные номера участников. Номера распределяет учитель,
                  приложение не бронирует их онлайн.
                </p>
                <button type="submit" className="primary-button full-button">
                  Это будет мой дизайн <ArrowRight size={17} />
                </button>
              </form>
            </Modal>
          )}

          {modal === "library" && (
            <Modal
              title="Мои маленькие шедевры"
              onClose={closeModal}
              wide={drafts.length > 0}
            >
              <p className="modal-intro">
                Плакаты хранятся в этом браузере. После очистки данных браузера
                они исчезнут, поэтому скачай готовые подарки.
              </p>
              {drafts.length === 0 ? (
                <div className="empty-library">
                  <DrawnHeart />
                  <h3>Первый подарок ещё впереди</h3>
                  <p>
                    Нажми на закладку под плакатом,
                    <br />
                    чтобы сохранить его здесь.
                  </p>
                  <button className="primary-button" onClick={closeModal}>
                    Вернуться в мастерскую <ArrowRight size={16} />
                  </button>
                </div>
              ) : (
                <div className="draft-grid">
                  {drafts.map((draft) => (
                    <div className="draft-item" key={draft.id}>
                      <button
                        className="draft-preview"
                        aria-label={`Открыть плакат «${draft.name}»`}
                        onClick={() => {
                          setWorkspace("poster");
                          setEditor(structuredClone(draft.state));
                          setActiveDraftId(draft.id);
                          setStep(1);
                          setModal(null);
                          setToast({
                            text: "Плакат открыт. Продолжим творить?",
                          });
                        }}
                      >
                        <PosterFrame state={draft.state} />
                      </button>
                      <h3>{draft.name}</h3>
                      <p>
                        {new Date(draft.savedAt).toLocaleDateString("ru-RU", {
                          day: "numeric",
                          month: "long",
                        })}
                      </p>
                      {deleteDraftId === draft.id ? (
                        <div className="delete-confirm">
                          <span>Удалить?</span>
                          <button onClick={() => removeDraft(draft.id)}>
                            Да
                          </button>
                          <button onClick={() => setDeleteDraftId(null)}>
                            Нет
                          </button>
                        </div>
                      ) : (
                        <button
                          className="delete-draft"
                          onClick={() => setDeleteDraftId(draft.id)}
                          aria-label={`Удалить плакат «${draft.name}»`}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Modal>
          )}

          {modal === "save" && (
            <Modal title="Сохраним твоё творение?" onClose={closeModal}>
              <p className="modal-intro">
                Можно будет вернуться, дописать пожелание или распечатать
                подарок ещё раз.
              </p>
              <form onSubmit={saveDraft}>
                <label className="field-label">
                  Название плаката
                  <input
                    value={draftName}
                    onChange={(event) => setDraftName(event.target.value)}
                    maxLength={40}
                    required
                    placeholder="Для любимой мамы"
                    autoFocus
                  />
                </label>
                {activeDraftId && (
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={saveAsNew}
                      onChange={(event) => setSaveAsNew(event.target.checked)}
                    />{" "}
                    Сохранить как новый плакат, не меняя прежний
                  </label>
                )}
                <p className="form-help">
                  <LockKeyhole size={13} /> Плакат и фотографии сохранятся
                  только в этом браузере.
                </p>
                <button className="primary-button full-button" type="submit">
                  <Bookmark size={17} /> Сохранить плакат
                </button>
              </form>
            </Modal>
          )}

          {modal === "preview" && (
            <Modal
              title="Смотри, как красиво"
              onClose={closeModal}
              className="preview-modal"
            >
              <div className="large-preview">
                <PosterFrame state={editor} />
              </div>
              <div className="large-preview-footer">
                <span>А4 · 210 × 297 мм</span>
                <button className="text-button" onClick={openSave}>
                  <Bookmark size={15} /> Сохранить
                </button>
              </div>
            </Modal>
          )}

          {modal === "download" && readyAssets && (
            <Modal title="Плакат готов!" onClose={closeModal}>
              <p className="modal-intro">
                Фотографии и пожелания уже включены в PDF. Нажми кнопку ниже,
                чтобы сохранить готовый файл.
              </p>
              <button
                className="primary-button full-button"
                onClick={() => saveBlob(readyAssets.pdfBlob, readyAssets.pdfName)}
              >
                <Download size={18} /> Сохранить PDF на устройство
              </button>
              <button
                className="secondary-button full-button"
                style={{ marginTop: 12 }}
                onClick={() => saveBlob(readyAssets.imageBlob, readyAssets.imageName)}
              >
                <ImagePlus size={18} /> Сохранить плакат картинкой
              </button>
              <p className="form-help">
                На iPhone, если открылся просмотр PDF, нажми «Поделиться» →
                «Сохранить в Файлы». На Android файл появится в загрузках.
              </p>
            </Modal>
          )}

          {modal === "print" && (
            <Modal title="Последний шаг до объятий" onClose={closeModal}>
              <p className="modal-intro">
                В окне печати выбери эти настройки, чтобы подарок получился
                таким же красивым, как на экране.
              </p>
              <div className="print-settings">
                <div>
                  <span>Бумага</span>
                  <strong>А4, книжная ориентация</strong>
                </div>
                <div>
                  <span>Масштаб</span>
                  <strong>100% или «По размеру страницы»</strong>
                </div>
                <div>
                  <span>Поля</span>
                  <strong>Минимальные или без полей</strong>
                </div>
                <div>
                  <span>Дополнительно</span>
                  <strong>Фон включён, колонтитулы выключены</strong>
                </div>
              </div>
              <p className="form-help">
                Если принтер не печатает без полей, выбери «По размеру
                страницы». Вокруг плаката останется аккуратная белая рамка.
              </p>
              <button
                className="primary-button full-button"
                onClick={() => void printPoster()}
              >
                <Printer size={18} /> Открыть окно печати
              </button>
            </Modal>
          )}
        </AnimatePresence>
        <div className="export-root" aria-hidden="true">
          <Poster id="export-poster" state={editor} />
        </div>
      </div>
      <div id="print-area" aria-hidden="true">
        <Poster state={editor} />
      </div>
    </MotionConfig>
  );
}

export default App;
