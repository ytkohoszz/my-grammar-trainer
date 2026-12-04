import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import type GrammarTrainerPlugin from "./main";
import { getActivePack } from "./packLoader";
import { BookPriorityMode } from "./types";
import { clearQuotesCache } from "./vaultQuotes";

export class GrammarTrainerSettingTab extends PluginSettingTab {
  private plugin: GrammarTrainerPlugin;

  constructor(app: App, plugin: GrammarTrainerPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("URL пакета упражнений")
      .setDesc(
        "Прямая HTTPS-ссылка на raw JSON (например, GitHub Raw или jsDelivr). Оставьте пустым для встроенного базового пакета."
      )
      .addText((text) =>
        text
          .setPlaceholder("https://raw.githubusercontent.com/.../grammar-pack.json")
          .setValue(this.plugin.data.settings.packSourceUrl)
          .onChange(async (value) => {
            this.plugin.data.settings.packSourceUrl = value.trim();
            await this.plugin.savePluginData();
          })
      );

    const active = getActivePack(this.plugin.data);
    const statusText = active.isRemote
      ? `Внешний пакет (кэш): ${active.pack.topics.length} тем, ${active.pack.exercises.length} упр.`
      : `Встроенный базовый пакет: ${active.pack.topics.length} тем, ${active.pack.exercises.length} упр.`;

    new Setting(containerEl)
      .setName("Синхронизация пакета")
      .setDesc(statusText)
      .addButton((btn) =>
        btn
          .setButtonText("Обновить")
          .setCta()
          .onClick(async () => {
            btn.setDisabled(true);
            btn.setButtonText("Обновление...");
            try {
              await this.plugin.syncRemotePack();
              new Notice("Пакет грамматики обновлён");
              this.display();
            } catch (err) {
              const message = err instanceof Error ? err.message : String(err);
              new Notice(`Ошибка обновления: ${message}`);
            } finally {
              btn.setDisabled(false);
              btn.setButtonText("Обновить");
            }
          })
      );

    const bookStats = this.plugin.getBookSourcesStats();
    const aiStatus = this.plugin.getAiPackStatus();
    const aiDate = aiStatus.updatedAt ? new Date(aiStatus.updatedAt) : null;
    const aiDesc = !aiStatus.exists
      ? "Файл _system/book-grammar-ai.json не найден. Создаётся на ПК командой npm run book-pack."
      : `Загружено: ${aiStatus.count} упр.${
          aiDate && !Number.isNaN(aiDate.getTime())
            ? ` · обновлено ${aiDate.toLocaleDateString("ru-RU")}`
            : ""
        }`;

    new Setting(containerEl)
      .setName("Глубокие упражнения из книг")
      .setDesc(aiDesc)
      .addButton((btn) =>
        btn.setButtonText("Обновить").onClick(async () => {
          await this.plugin.loadBookExercises();
          this.plugin.refreshOpenViews();
          const next = this.plugin.getAiPackStatus();
          new Notice(next.exists ? `Глубоких упражнений: ${next.count}` : "Файл не найден");
          this.display();
        })
      );
    new Setting(containerEl)
      .setName("Файл цитат из книг")
      .setDesc(
        bookStats.quotes > 0
          ? `Найдено из цитат: ${bookStats.quotes} упр.`
          : "Путь к заметке с английскими цитатами."
      )
      .addText((text) =>
        text
          .setPlaceholder("Знания/Цитаты из книг.md")
          .setValue(this.plugin.data.settings.quotesFilePath)
          .onChange(async (value) => {
            this.plugin.data.settings.quotesFilePath = value.trim();
            clearQuotesCache();
            await this.plugin.savePluginData();
          })
      )
      .addButton((btn) =>
        btn.setButtonText("Обновить").onClick(async () => {
          clearQuotesCache();
          await this.plugin.loadBookExercises();
          this.plugin.refreshOpenViews();
          const nextStats = this.plugin.getBookSourcesStats();
          new Notice(`Из цитат: ${nextStats.quotes} упр.`);
          this.display();
        })
      );

    new Setting(containerEl)
      .setName("Извлечение из EPUB")
      .setDesc(
        bookStats.epub > 0
          ? `В кэше: ${bookStats.epub} упр. (без спойлеров, с запасом −5% от прогресса).`
          : "Автоматически брать предложения из прочитанных глав EPUB."
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.data.settings.enableEpubExtraction)
          .onChange(async (value) => {
            this.plugin.data.settings.enableEpubExtraction = value;
            await this.plugin.savePluginData();
            if (value) {
              await this.plugin.syncEpubBookExercises(false);
            } else {
              await this.plugin.loadBookExercises();
            }
            this.plugin.refreshOpenViews();
            this.display();
          })
      );

    if (this.plugin.data.settings.enableEpubExtraction) {
      new Setting(containerEl)
        .setName("Папка заметок книг")
        .setDesc("Сканируются книги со статусом «Читаю» и «Прочитано».")
        .addText((text) =>
          text
            .setPlaceholder("Знания/Книги")
            .setValue(this.plugin.data.settings.booksFolderPath)
            .onChange(async (value) => {
              this.plugin.data.settings.booksFolderPath = value.trim();
              await this.plugin.savePluginData();
            })
        )
        .addButton((btn) =>
          btn.setButtonText("Пересканировать").onClick(async () => {
            btn.setDisabled(true);
            btn.setButtonText("Сканирование...");
            try {
              const res = await this.plugin.syncEpubBookExercises(true);
              this.plugin.refreshOpenViews();
              new Notice(
                `Книг: ${res.totalBooks} · упражнений из EPUB: ${res.exercises.length}`
              );
              this.display();
            } catch (err) {
              const message = err instanceof Error ? err.message : String(err);
              new Notice(`Ошибка EPUB: ${message}`);
            } finally {
              btn.setDisabled(false);
              btn.setButtonText("Пересканировать");
            }
          })
        );
    }

    new Setting(containerEl)
      .setName("Приоритет книг")
      .setDesc("Источник упражнений в «Фокусе дня».")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("books-first", "Сначала книги")
          .addOption("books-only", "Только книги")
          .addOption("balanced", "Поровну с базовым пакетом")
          .setValue(this.plugin.data.settings.bookPriorityMode ?? "books-first")
          .onChange(async (value) => {
            this.plugin.data.settings.bookPriorityMode = value as BookPriorityMode;
            await this.plugin.savePluginData();
          })
      );

    new Setting(containerEl)
      .setName("Озвучка фраз")
      .setDesc("Кнопка прослушивания правильной фразы после ответа.")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.data.settings.enableTts ?? true)
          .onChange(async (value) => {
            this.plugin.data.settings.enableTts = value;
            await this.plugin.savePluginData();
            this.display();
          })
      );

    if (this.plugin.data.settings.enableTts ?? true) {
      new Setting(containerEl)
        .setName("Озвучивать после ответа")
        .setDesc("Автоматически читать фразу вслух. Удобно в наушниках.")
        .addToggle((toggle) =>
          toggle
            .setValue(this.plugin.data.settings.autoSpeakOnAnswer ?? false)
            .onChange(async (value) => {
              this.plugin.data.settings.autoSpeakOnAnswer = value;
              await this.plugin.savePluginData();
            })
        );
    }

    new Setting(containerEl)
      .setName("Цель дня (Фокус)")
      .setDesc("Количество упражнений в дневном сете одной темы.")
      .addSlider((slider) =>
        slider
          .setLimits(3, 12, 1)
          .setValue(this.plugin.data.settings.dailyGoal)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.data.settings.dailyGoal = value;
            await this.plugin.savePluginData();
          })
      );

    new Setting(containerEl)
      .setName("Автопереход при верном ответе")
      .setDesc(
        "Плавно переходить к следующему заданию через 0.9 сек. Тап по объяснению ставит паузу."
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.data.settings.autoAdvanceOnCorrect)
          .onChange(async (value) => {
            this.plugin.data.settings.autoAdvanceOnCorrect = value;
            await this.plugin.savePluginData();
          })
      );

    new Setting(containerEl)
      .setName("Длина сессии по теме")
      .setDesc("Количество упражнений при запуске темы из карты или разбора ошибок.")
      .addSlider((slider) =>
        slider
          .setLimits(5, 30, 1)
          .setValue(this.plugin.data.settings.sessionLength)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.data.settings.sessionLength = value;
            await this.plugin.savePluginData();
          })
      );
  }
}