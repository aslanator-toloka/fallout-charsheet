# Fallout Classic: расширения Owlbear Rodeo

Два независимых расширения Owlbear Rodeo для настольной конверсии Fallout.

Лист персонажа заполняется прямо в комнате и хранится в её метаданных, так что
игрок увидит свои записи и с другого устройства. Музыкальное расширение даёт
Смотрителю два круговых микшера и синхронно проигрывает записи всей комнате.

## Как поставить в комнату

«Extensions» → «Add Custom Extension». Расширения устанавливаются отдельно.

Лист персонажа:

```
https://aslanator-toloka.github.io/fallout-charsheet/manifest.json
```

Музыка:

```
https://aslanator-toloka.github.io/fallout-charsheet/music-extension/manifest.json
```

## Что это за файлы

Корень репозитория — собранный лист персонажа. `music-extension/` — отдельный
музыкальный пульт и фоновый плеер. `music/` — его библиотека и аудиофайлы.
Оба расширения содержат собственный SDK Owlbear Rodeo и лицензию.

Файлы пересобираются из основного проекта командами `tools/sheet/build_obr.py`
и `tools/music/build_extension.py`; править их здесь руками смысла нет.
