# Fallout Classic: лист персонажа

Расширение Owlbear Rodeo — лист персонажа настольной конверсии Fallout.
Заполняется прямо в комнате, хранится в её метаданных, так что игрок увидит
свои записи и с другого устройства.

## Как поставить в комнату

«Extensions» → «Add Custom Extension» → адрес манифеста:

```
https://aslanator-toloka.github.io/fallout-charsheet/manifest.json
```

## Что это за файлы

Собранная статика: `index.html` со вложенной схемой листа и кодом,
`manifest.json`, `icon.svg` и вендорный SDK Owlbear Rodeo
(`obr-sdk.js`, `event-emitter.js` — лицензия в `LICENSE-owlbear-sdk`).

Папка пересобирается из основного проекта командой `tools/sheet/build_obr.py`;
править файлы здесь руками смысла нет — следующая сборка их перезапишет.
