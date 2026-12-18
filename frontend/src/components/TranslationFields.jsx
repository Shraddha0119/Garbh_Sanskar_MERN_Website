import React from "react";
import { useI18n } from "../i18n";

/*
  Hindi and Marathi versions of admin-managed content (courses, lessons, activities, announcements).
  Inputs are named `<field>__<lang>`; readTranslations() turns the submitted form back into
  { hi: { field }, mr: { field } } for the API. Empty fields fall back to the English text on the website.
*/
const LANGS = [
  ["hi", "हिंदी (Hindi)"],
  ["mr", "मराठी (Marathi)"],
];

export function readTranslations(formData, fields) {
  const out = {};
  LANGS.forEach(([lang]) => {
    const item = {};
    fields.forEach(({ name, list }) => {
      const raw = String(formData.get(`${name}__${lang}`) || "");
      if (list) {
        const lines = raw.split("\n").map((x) => x.trim()).filter(Boolean);
        if (lines.length) item[name] = lines;
      } else if (raw.trim()) item[name] = raw.trim();
    });
    if (Object.keys(item).length) out[lang] = item;
  });
  return out;
}

export default function TranslationFields({ fields, values = {}, open = false }) {
  const { t } = useI18n();
  const filled = LANGS.filter(([lang]) => values?.[lang] && Object.keys(values[lang]).length).length;
  return (
    <details className="translation-fields" open={open || undefined}>
      <summary>
        {t("Hindi and Marathi versions")}
        <small>{filled ? t("{n} of 2 languages added", { n: filled }) : t("Not added yet · English is shown until you add them")}</small>
      </summary>
      <p className="translation-fields-hint">{t("Write the translation yourself or paste a reviewed one. Leave a field empty to show the English text.")}</p>
      <div className="translation-fields-grid">
        {LANGS.map(([lang, label]) => (
          <fieldset key={lang} lang={lang}>
            <legend>{label}</legend>
            {fields.map(({ name, label: fieldLabel, list, multiline, maxLength }) => {
              const value = values?.[lang]?.[name];
              const defaultValue = Array.isArray(value) ? value.join("\n") : value || "";
              return (
                <label key={name}>
                  {t(fieldLabel)}
                  {list || multiline ? (
                    <textarea name={`${name}__${lang}`} defaultValue={defaultValue} maxLength={maxLength} rows={list ? 4 : 3} />
                  ) : (
                    <input name={`${name}__${lang}`} defaultValue={defaultValue} maxLength={maxLength} />
                  )}
                </label>
              );
            })}
          </fieldset>
        ))}
      </div>
    </details>
  );
}
