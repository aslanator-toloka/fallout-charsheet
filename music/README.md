# Музыка для Owlbear Rodeo

Категории перенесены из `land_of_eem`, сами записи не переносились.

- обычная музыка: `music/tracks/<category>/`
- зацикленный фон: `music/ambience/<category>/`
- описание категорий: `music/categories.json`
- собранная библиотека для расширения: `music/library.json`

После добавления файлов запустить:

```bash
python3 tools/music/build_library.py
python3 tools/sheet/build_obr.py
```

Расширение берёт `library.json` и аудио относительными URL с того же GitHub Pages,
на котором лежит `docs/obr/manifest.json`. Ссылки внутри Owlbear вводить не надо.

Поддерживаются `.mp3`, `.ogg`, `.wav`, `.m4a`, `.aac` и `.flac`. Для браузеров
надёжнее всего MP3. Один файл в обычном Git-репозитории GitHub должен быть меньше
100 MiB; Git LFS с GitHub Pages не работает.
