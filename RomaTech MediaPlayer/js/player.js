
"use strict";

/*
 * RomaTech Media Player
 * Alpha 1.0
 * Main application script
 */

document.addEventListener("DOMContentLoaded", () => {

    // ================================================
    // 1. Элементы интерфейса
    // ================================================

    const $ = (id) => document.getElementById(id);

    const audio = $("audio");
    const video = $("media");
    const videoWrap = $("video-wrap");
    const audioVisual = document.querySelector(".audio-visual");

    const filePicker = $("file-picker");
    const addFilesButton = $("add-files");
    const clearListButton = $("clear-list");

    const playButton = $("play");
    const previousButton = $("previous");
    const nextButton = $("next");
    const repeatButton = $("repeat");

    const seek = $("seek");
    const currentTime = $("current-time");
    const duration = $("duration");
    const volume = $("volume");

    const playlist = $("playlist");
    const playlistEmpty = $("playlist-empty");
    const trackCount = $("track-count");

    const trackTitle = $("track-title");
    const trackSubtitle = $("track-subtitle");
    const mediaKind = $("media-kind");

    const settingsToggle = $("settings-toggle");
    const settingsPanel = $("settings");
    const settingsClose = $("settings-close");

    const themeSelect = $("theme-select");
    const userThemeLink = $("user-theme");

    const importCssButton = $("import-css");
    const importZipButton = $("import-zip");
    const cssPicker = $("css-picker");
    const zipPicker = $("zip-picker");
    const customThemesContainer = $("custom-themes");

    const toast = $("toast");

    // ================================================
    // 2. Настройки и состояние
    // ================================================

    const STORAGE_KEYS = {
        themes: "romatech-alpha-themes",
        selectedTheme: "romatech-alpha-selected-theme"
    };

    const MAX_CSS_SIZE = 512 * 1024;
    const MAX_ZIP_SIZE = 5 * 1024 * 1024;

    let tracks = [];
    let currentIndex = -1;

    let repeatEnabled = false;
    let toastTimer = null;

    let customThemes = [];
    let selectedTheme = "dark";

    let activeThemeUrl = null;

    // ================================================
    // 3. Вспомогательные функции
    // ================================================

    function showToast(message) {
        if (!toast) return;

        toast.textContent = message;
        toast.classList.remove("hidden");
        toast.classList.add("visible");

        clearTimeout(toastTimer);

        toastTimer = setTimeout(() => {
            toast.classList.remove("visible");
            toast.classList.add("hidden");
        }, 2800);
    }

    function formatTime(value) {
        if (!Number.isFinite(value) || value < 0) {
            return "0:00";
        }

        const minutes = Math.floor(value / 60);
        const seconds = Math.floor(value % 60);

        return `${minutes}:${String(seconds).padStart(2, "0")}`;
    }

    function getActiveMedia() {
        return currentIndex >= 0 &&
            tracks[currentIndex]?.type === "video"
            ? video
            : audio;
    }

    function isVideoFile(file) {
        return file.type.startsWith("video/") ||
            /\.(mp4|webm|ogv|mov|m4v|avi|mkv)$/i.test(file.name);
    }

    function isAudioFile(file) {
        return file.type.startsWith("audio/") ||
            /\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|wma)$/i.test(file.name);
    }

    function updatePlayButton() {
        if (!playButton) return;

        const media = getActiveMedia();
        const isPlaying = media && !media.paused;

        playButton.textContent = isPlaying ? "Ⅱ" : "▶";
        playButton.setAttribute(
            "aria-label",
            isPlaying ? "Пауза" : "Воспроизвести"
        );
    }

    function updateTimeline() {
        const media = getActiveMedia();

        if (!media) return;

        const position = Number.isFinite(media.currentTime)
            ? media.currentTime
            : 0;

        const total = Number.isFinite(media.duration)
            ? media.duration
            : 0;

        if (seek) {
            seek.max = String(total);
            seek.value = String(Math.min(position, total || 0));
        }

        if (currentTime) {
            currentTime.textContent = formatTime(position);
        }

        if (duration) {
            duration.textContent = formatTime(total);
        }
    }

    function updateTrackCount() {
        if (trackCount) {
            trackCount.textContent = String(tracks.length);
        }

        if (playlistEmpty) {
            playlistEmpty.classList.toggle(
                "hidden",
                tracks.length > 0
            );
        }
    }

    function releaseTrackUrls() {
        for (const track of tracks) {
            URL.revokeObjectURL(track.url);
        }
    }

    // ================================================
    // 4. Плейлист
    // ================================================

    function renderPlaylist() {
        if (!playlist) return;

        playlist.replaceChildren();

        tracks.forEach((track, index) => {
            const item = document.createElement("button");
            item.type = "button";
            item.className = "playlist-item";

            if (index === currentIndex) {
                item.classList.add("active");
            }

            const title = document.createElement("span");
            title.className = "playlist-item-title";
            title.textContent = track.name;

            const type = document.createElement("span");
            type.className = "playlist-item-type";
            type.textContent = track.type === "video" ? "Видео" : "Аудио";

            item.append(title, type);

            item.addEventListener("click", () => {
                loadTrack(index);
                playTrack();
            });

            playlist.appendChild(item);
        });

        updateTrackCount();
    }

    function addFiles(fileList) {
        const files = Array.from(fileList || []);

        const supportedFiles = files.filter((file) => {
            return isAudioFile(file) || isVideoFile(file);
        });

        if (supportedFiles.length === 0) {
            showToast("Не найдено поддерживаемых медиафайлов.");
            return;
        }

        for (const file of supportedFiles) {
            const type = isVideoFile(file) ? "video" : "audio";

            tracks.push({
                name: file.name,
                file,
                type,
                url: URL.createObjectURL(file)
            });
        }

        renderPlaylist();

        if (currentIndex === -1) {
            loadTrack(0);
        }

        showToast(`Добавлено файлов: ${supportedFiles.length}`);
    }

    function clearPlaylist() {
        stopPlayback();
        releaseTrackUrls();

        tracks = [];
        currentIndex = -1;

        if (audio) {
            audio.removeAttribute("src");
            audio.load();
        }

        if (video) {
            video.removeAttribute("src");
            video.load();
        }

        if (videoWrap) {
            videoWrap.classList.add("hidden");
        }

        if (audioVisual) {
            audioVisual.classList.remove("hidden");
        }

        if (trackTitle) {
            trackTitle.textContent = "Нет выбранного трека";
        }

        if (trackSubtitle) {
            trackSubtitle.textContent = "Добавь аудио или видео";
        }

        if (mediaKind) {
            mediaKind.textContent = "МЕДИА";
        }

        updateTimeline();
        updatePlayButton();
        renderPlaylist();

        showToast("Плейлист очищен.");
    }

    // ================================================
    // 5. Воспроизведение
    // ================================================

    function stopPlayback() {
        [audio, video].forEach((media) => {
            if (!media) return;

            media.pause();
            media.currentTime = 0;
        });
    }

    function loadTrack(index) {
        if (index < 0 || index >= tracks.length) return;

        const track = tracks[index];

        stopPlayback();

        currentIndex = index;

        if (audio) {
            audio.removeAttribute("src");
            audio.load();
        }

        if (video) {
            video.removeAttribute("src");
            video.load();
        }

        const isVideo = track.type === "video";
        const activeMedia = isVideo ? video : audio;

        if (!activeMedia) {
            showToast("Не найден элемент воспроизведения.");
            return;
        }

        activeMedia.src = track.url;
        activeMedia.load();

        if (videoWrap) {
            videoWrap.classList.toggle("hidden", !isVideo);
        }

        if (audioVisual) {
            audioVisual.classList.toggle("hidden", isVideo);
        }

        if (trackTitle) {
            trackTitle.textContent = track.name;
        }

        if (trackSubtitle) {
            trackSubtitle.textContent = isVideo
                ? "Видеофайл"
                : "Аудиофайл";
        }

        if (mediaKind) {
            mediaKind.textContent = isVideo ? "ВИДЕО" : "АУДИО";
        }

        if (volume) {
            activeMedia.volume = Number(volume.value);
        }

        updateTimeline();
        updatePlayButton();
        renderPlaylist();
    }

    async function playTrack() {
        if (currentIndex === -1 && tracks.length > 0) {
            loadTrack(0);
        }

        const media = getActiveMedia();

        if (!media || !media.src) {
            showToast("Сначала добавь файл в плейлист.");
            return;
        }

        try {
            await media.play();
        } catch (error) {
            console.error("Playback error:", error);
            showToast("Не удалось воспроизвести этот файл.");
        }

        updatePlayButton();
    }

    function pauseTrack() {
        const media = getActiveMedia();

        if (media) {
            media.pause();
        }

        updatePlayButton();
    }

    function togglePlayback() {
        const media = getActiveMedia();

        if (!media || !media.src) {
            playTrack();
            return;
        }

        if (media.paused) {
            playTrack();
        } else {
            pauseTrack();
        }
    }

    function playNext() {
        if (tracks.length === 0 || currentIndex === -1) return;

        if (currentIndex + 1 >= tracks.length) {
            stopPlayback();
            updatePlayButton();
            updateTimeline();
            return;
        }

        loadTrack(currentIndex + 1);
        playTrack();
    }

    function playPrevious() {
        if (tracks.length === 0 || currentIndex === -1) return;

        if (currentIndex === 0) {
            loadTrack(tracks.length - 1);
        } else {
            loadTrack(currentIndex - 1);
        }

        playTrack();
    }

    function handleTrackEnded() {
        if (repeatEnabled) {
            const media = getActiveMedia();

            if (media) {
                media.currentTime = 0;
                playTrack();
            }

            return;
        }

        playNext();
    }

    // ================================================
    // 6. Перемотка и громкость
    // ================================================

    function setVolume(value) {
        const normalized = Math.min(
            1,
            Math.max(0, Number(value))
        );

        if (audio) audio.volume = normalized;
        if (video) video.volume = normalized;
    }

    function seekTo(value) {
        const media = getActiveMedia();

        if (!media || !Number.isFinite(media.duration)) return;

        media.currentTime = Number(value);
        updateTimeline();
    }

    // ================================================
    // 7. Настройки интерфейса
    // ================================================

    function setSettingsVisible(visible) {
        if (!settingsPanel || !settingsToggle) return;

        settingsPanel.classList.toggle("hidden", !visible);

        settingsToggle.setAttribute(
            "aria-expanded",
            String(visible)
        );
    }

    settingsToggle?.addEventListener("click", () => {
        const isVisible = !settingsPanel.classList.contains("hidden");
        setSettingsVisible(!isVisible);
    });

    settingsClose?.addEventListener("click", () => {
        setSettingsVisible(false);
    });

    // ================================================
    // 8. Сохранение и загрузка тем
    // ================================================

    function saveThemes() {
        try {
            localStorage.setItem(
                STORAGE_KEYS.themes,
                JSON.stringify(customThemes)
            );
        } catch (error) {
            console.error("Theme storage error:", error);
            showToast("Не удалось сохранить темы.");
        }
    }

    function loadSavedThemes() {
        try {
            const savedThemes = localStorage.getItem(STORAGE_KEYS.themes);
            const savedSelection = localStorage.getItem(
                STORAGE_KEYS.selectedTheme
            );

            if (savedThemes) {
                const parsed = JSON.parse(savedThemes);

                if (Array.isArray(parsed)) {
                    customThemes = parsed.filter((theme) => {
                        return theme &&
                            typeof theme.id === "string" &&
                            typeof theme.name === "string" &&
                            typeof theme.css === "string" &&
                            theme.css.length <= MAX_CSS_SIZE;
                    });
                }
            }

            if (savedSelection) {
                selectedTheme = savedSelection;
            }

        } catch (error) {
            console.error("Theme loading error:", error);
            customThemes = [];
            selectedTheme = "dark";
        }
    }

    function saveSelectedTheme(id) {
        selectedTheme = id;

        try {
            localStorage.setItem(
                STORAGE_KEYS.selectedTheme,
                id
            );
        } catch (error) {
            console.warn("Could not save selected theme:", error);
        }
    }

    // ================================================
    // 9. Применение тем
    // ================================================

    function clearCustomTheme() {
        if (userThemeLink) {
            userThemeLink.removeAttribute("href");
        }

        if (activeThemeUrl) {
            URL.revokeObjectURL(activeThemeUrl);
            activeThemeUrl = null;
        }
    }

    function applyCssText(cssText) {
        if (!userThemeLink) return;

        clearCustomTheme();

        const blob = new Blob([cssText], {
            type: "text/css"
        });

        activeThemeUrl = URL.createObjectURL(blob);
        userThemeLink.href = activeThemeUrl;
    }

    function applyTheme(id) {
        if (id === "dark") {
            clearCustomTheme();
            saveSelectedTheme("dark");

            if (themeSelect) {
                themeSelect.value = "dark";
            }

            return;
        }

        if (id === "light") {
            clearCustomTheme();

            if (userThemeLink) {
                userThemeLink.href = "themes/light.css";
            }

            saveSelectedTheme("light");

            if (themeSelect) {
                themeSelect.value = "light";
            }

            return;
        }

        const theme = customThemes.find((item) => item.id === id);

        if (!theme) {
            applyTheme("dark");
            return;
        }

        applyCssText(theme.css);
        saveSelectedTheme(id);

        if (themeSelect) {
            themeSelect.value = "dark";
        }
    }

    function renderCustomThemes() {
        if (!customThemesContainer) return;

        customThemesContainer.replaceChildren();

        if (customThemes.length === 0) {
            const message = document.createElement("p");
            message.textContent = "Пользовательских тем пока нет.";
            customThemesContainer.appendChild(message);
            return;
        }

        customThemes.forEach((theme) => {
            const row = document.createElement("div");
            row.className = "custom-theme-item";

            const name = document.createElement("span");
            name.textContent = theme.name;

            const applyButton = document.createElement("button");
            applyButton.type = "button";
            applyButton.textContent = "Применить";

            applyButton.addEventListener("click", () => {
                applyTheme(theme.id);
                showToast(`Тема «${theme.name}» применена.`);
            });

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.textContent = "Удалить";

            deleteButton.addEventListener("click", () => {
                const wasSelected = selectedTheme === theme.id;

                customThemes = customThemes.filter(
                    (item) => item.id !== theme.id
                );

                saveThemes();
                renderCustomThemes();

                if (wasSelected) {
                    applyTheme("dark");
                }

                showToast("Тема удалена.");
            });

            row.append(name, applyButton, deleteButton);
            customThemesContainer.appendChild(row);
        });
    }

    // ================================================
    // 10. Импорт CSS
    // ================================================

    async function importCssTheme(file) {
        if (!file) return;

        if (file.size > MAX_CSS_SIZE) {
            showToast("Размер CSS-файла превышает 512 КБ.");
            return;
        }

        try {
            const cssText = await file.text();

            if (!cssText.trim()) {
                showToast("CSS-файл пуст.");
                return;
            }

            const name = file.name.replace(/\.css$/i, "");

            addCustomTheme(name, cssText);

        } catch (error) {
            console.error("CSS import error:", error);
            showToast("Не удалось прочитать CSS-файл.");
        }
    }

    function addCustomTheme(name, cssText) {
        if (cssText.length > MAX_CSS_SIZE) {
            showToast("CSS-файл слишком большой.");
            return;
        }

        const theme = {
            id: `custom-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 8)}`,
            name,
            css: cssText
        };

        customThemes.push(theme);

        saveThemes();
        renderCustomThemes();
        applyTheme(theme.id);

        showToast(`Тема «${name}» установлена.`);
    }

    // ================================================
    // 11. Импорт ZIP
    // ================================================

    async function importZipTheme(file) {
        if (!file) return;

        if (file.size > MAX_ZIP_SIZE) {
            showToast("Размер ZIP-архива превышает 5 МБ.");
            return;
        }

        if (!window.JSZip) {
            showToast("JSZip не подключён. Проверь файл jszip.min.js.");
            return;
        }

        try {
            const zip = await window.JSZip.loadAsync(file);

            const cssEntries = Object.keys(zip.files).filter((path) => {
                const entry = zip.files[path];

                return !entry.dir && /\.css$/i.test(path);
            });

            if (cssEntries.length === 0) {
                showToast("В ZIP-архиве не найден CSS-файл.");
                return;
            }

            const selectedPath =
                cssEntries.find((path) => {
                    return /(^|\/)theme\.css$/i.test(path);
                }) || cssEntries[0];

            const selectedEntry = zip.files[selectedPath];

            if (
                selectedEntry._data &&
                selectedEntry._data.uncompressedSize > MAX_CSS_SIZE
            ) {
                showToast("CSS-файл внутри архива слишком большой.");
                return;
            }

            const cssText = await selectedEntry.async("string");

            if (cssText.length > MAX_CSS_SIZE) {
                showToast("CSS-файл внутри архива слишком большой.");
                return;
            }

            const filename = selectedPath.split("/").pop();
            const themeName = filename.replace(/\.css$/i, "");

            addCustomTheme(themeName, cssText);

        } catch (error) {
            console.error("ZIP import error:", error);
            showToast("Не удалось прочитать ZIP-архив.");
        }
    }

    // ================================================
    // 12. События интерфейса
    // ================================================

    addFilesButton?.addEventListener("click", () => {
        filePicker?.click();
    });

    filePicker?.addEventListener("change", () => {
        addFiles(filePicker.files);
        filePicker.value = "";
    });

    clearListButton?.addEventListener("click", clearPlaylist);

    playButton?.addEventListener("click", togglePlayback);
    previousButton?.addEventListener("click", playPrevious);
    nextButton?.addEventListener("click", playNext);

    repeatButton?.addEventListener("click", () => {
        repeatEnabled = !repeatEnabled;

        repeatButton.classList.toggle("active", repeatEnabled);

        repeatButton.setAttribute(
            "aria-pressed",
            String(repeatEnabled)
        );

        showToast(
            repeatEnabled
                ? "Повтор текущего трека включён."
                : "Повтор выключен."
        );
    });

    volume?.addEventListener("input", () => {
        setVolume(volume.value);
    });

    seek?.addEventListener("input", () => {
        seekTo(seek.value);
    });

    themeSelect?.addEventListener("change", () => {
        applyTheme(themeSelect.value);
    });

    importCssButton?.addEventListener("click", () => {
        cssPicker?.click();
    });

    cssPicker?.addEventListener("change", () => {
        importCssTheme(cssPicker.files[0]);
        cssPicker.value = "";
    });

    importZipButton?.addEventListener("click", () => {
        zipPicker?.click();
    });

    zipPicker?.addEventListener("change", () => {
        importZipTheme(zipPicker.files[0]);
        zipPicker.value = "";
    });

    // ================================================
    // 13. События аудио и видео
    // ================================================

    [audio, video].forEach((media) => {
        if (!media) return;

        media.addEventListener("timeupdate", () => {
            if (media === getActiveMedia()) {
                updateTimeline();
            }
        });

        media.addEventListener("loadedmetadata", () => {
            if (media === getActiveMedia()) {
                updateTimeline();
            }
        });

        media.addEventListener("play", updatePlayButton);
        media.addEventListener("pause", updatePlayButton);

        media.addEventListener("ended", () => {
            if (media === getActiveMedia()) {
                handleTrackEnded();
            }
        });

        media.addEventListener("error", () => {
            if (media.src && media === getActiveMedia()) {
                showToast(
                    "Ошибка воспроизведения. Формат может не поддерживаться."
                );
            }
        });
    });

    // ================================================
    // 14. Горячие клавиши
    // ================================================

    document.addEventListener("keydown", (event) => {
        const target = event.target;

        if (
            target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement ||
            target instanceof HTMLSelectElement ||
            target?.isContentEditable
        ) {
            return;
        }

        if (event.code === "Space") {
            event.preventDefault();
            togglePlayback();
        }

        if (event.code === "ArrowRight") {
            const media = getActiveMedia();

            if (media && Number.isFinite(media.duration)) {
                media.currentTime = Math.min(
                    media.duration,
                    media.currentTime + 5
                );
            }
        }

        if (event.code === "ArrowLeft") {
            const media = getActiveMedia();

            if (media) {
                media.currentTime = Math.max(
                    0,
                    media.currentTime - 5
                );
            }
        }

        if (event.code === "Escape") {
            setSettingsVisible(false);
        }
    });

    // ================================================
    // 15. Инициализация
    // ================================================

    loadSavedThemes();
    renderCustomThemes();

    const savedThemeExists =
        selectedTheme === "dark" ||
        selectedTheme === "light" ||
        customThemes.some((theme) => theme.id === selectedTheme);

    applyTheme(savedThemeExists ? selectedTheme : "dark");

    setVolume(volume ? volume.value : 0.8);

    updateTrackCount();
    updateTimeline();
    updatePlayButton();

    console.log("RomaTech Media Player Alpha 1.0 started.");

});
