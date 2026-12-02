//! The few words Rust shows itself (the tray menu and Windows notifications),
//! in the app's language. Everything else is translated in the webview
//! (`src/i18n`), including error messages Rust returns: the UI looks them up
//! by their English text (`src/i18n/rust.ts` lists them).
//!
//! Same languages, in the same order, as `LANGUAGES` in `src/i18n/index.ts`.

use serde_json::Value;

pub const LANGS: [&str; 10] = ["en", "es", "pt-BR", "zh-CN", "hi", "fr", "de", "ja", "ru", "id"];

/// `general.language` from settings; "system" (or anything unknown) follows Windows' display language.
pub fn language(settings: Option<&Value>) -> &'static str {
    let pref = settings.and_then(|v| v.pointer("/general/language")).and_then(Value::as_str).unwrap_or("system");
    LANGS.iter().find(|l| **l == pref).copied().unwrap_or_else(system_language)
}

#[cfg(windows)]
fn system_language() -> &'static str {
    from_langid(unsafe { windows::Win32::Globalization::GetUserDefaultUILanguage() })
}

#[cfg(not(windows))]
fn system_language() -> &'static str {
    "en"
}

/// A Windows language id (LANGID) -> the closest language StephsCal speaks, else English.
pub fn from_langid(id: u16) -> &'static str {
    match id & 0x3ff {
        0x0a => "es",
        0x16 => "pt-BR",
        0x04 => "zh-CN",
        0x39 => "hi",
        0x0c => "fr",
        0x07 => "de",
        0x11 => "ja",
        0x19 => "ru",
        0x21 => "id",
        _ => "en",
    }
}

#[derive(Clone, Copy)]
pub enum Text {
    Settings,
    EditWidgets,
    DoneEditing,
    RefreshCalendars,
    ShowBehindIcons,
    StartWithWindows,
    Quit,
    /// `{v}`: the new version.
    RestartToUpdate,
    UpdateReadyTitle,
    /// `{v}`: the new version.
    UpdateReadyBody,
    UpdatedTitle,
    /// `{v}`: the version now installed.
    UpdatedBody,
}

/// `text` in `lang`, with `{v}` replaced by `v`.
pub fn tr(lang: &str, text: Text, v: &str) -> String {
    let i = LANGS.iter().position(|l| *l == lang).unwrap_or(0);
    TABLE[text as usize][i].replace("{v}", v)
}

// Rows follow `Text`; columns follow `LANGS`.
const TABLE: [[&str; 10]; 12] = [
    ["Settings…", "Configuración…", "Configurações…", "设置…", "सेटिंग्स…", "Paramètres…", "Einstellungen…", "設定…", "Настройки…", "Pengaturan…"],
    ["Edit widgets", "Editar widgets", "Editar widgets", "编辑小组件", "विजेट संपादित करें", "Modifier les widgets", "Widgets bearbeiten", "ウィジェットを編集", "Изменить виджеты", "Edit widget"],
    ["Done editing", "Terminar de editar", "Concluir edição", "完成编辑", "संपादन पूरा करें", "Terminer la modification", "Bearbeitung beenden", "編集を完了", "Завершить изменение", "Selesai mengedit"],
    ["Refresh calendars", "Actualizar calendarios", "Atualizar calendários", "刷新日历", "कैलेंडर रीफ़्रेश करें", "Actualiser les calendriers", "Kalender aktualisieren", "カレンダーを更新", "Обновить календари", "Segarkan kalender"],
    [
        "Show behind desktop icons",
        "Mostrar detrás de los iconos del escritorio",
        "Mostrar atrás dos ícones da área de trabalho",
        "显示在桌面图标后面",
        "डेस्कटॉप आइकन के पीछे दिखाएँ",
        "Afficher derrière les icônes du bureau",
        "Hinter den Desktopsymbolen anzeigen",
        "デスクトップ アイコンの後ろに表示",
        "Показывать за значками рабочего стола",
        "Tampilkan di belakang ikon desktop",
    ],
    ["Start with Windows", "Iniciar con Windows", "Iniciar com o Windows", "开机时启动", "Windows के साथ शुरू करें", "Démarrer avec Windows", "Mit Windows starten", "Windows の起動時に開始", "Запускать вместе с Windows", "Mulai bersama Windows"],
    ["Quit StephsCal", "Salir de StephsCal", "Sair do StephsCal", "退出 StephsCal", "StephsCal बंद करें", "Quitter StephsCal", "StephsCal beenden", "StephsCal を終了", "Выйти из StephsCal", "Keluar dari StephsCal"],
    [
        "Restart to update to {v}",
        "Reiniciar para actualizar a {v}",
        "Reiniciar para atualizar para {v}",
        "重启以更新到 {v}",
        "{v} पर अपडेट करने के लिए रीस्टार्ट करें",
        "Redémarrer pour passer à la version {v}",
        "Neu starten, um auf {v} zu aktualisieren",
        "再起動して {v} に更新",
        "Перезапустить для обновления до {v}",
        "Mulai ulang untuk memperbarui ke {v}",
    ],
    [
        "A StephsCal update is ready",
        "Hay una actualización de StephsCal lista",
        "Uma atualização do StephsCal está pronta",
        "StephsCal 更新已就绪",
        "StephsCal का अपडेट तैयार है",
        "Une mise à jour de StephsCal est prête",
        "Ein StephsCal-Update ist bereit",
        "StephsCal の更新の準備ができました",
        "Обновление StephsCal готово",
        "Pembaruan StephsCal sudah siap",
    ],
    [
        "Version {v} is available. Select to see what's new and install it.",
        "La versión {v} está disponible. Selecciona para ver las novedades e instalarla.",
        "A versão {v} está disponível. Selecione para ver as novidades e instalar.",
        "版本 {v} 现已推出。选择以查看新功能并安装。",
        "संस्करण {v} उपलब्ध है। नया क्या है देखने और इंस्टॉल करने के लिए चुनें।",
        "La version {v} est disponible. Sélectionnez pour voir les nouveautés et l'installer.",
        "Version {v} ist verfügbar. Auswählen, um die Neuerungen zu sehen und sie zu installieren.",
        "バージョン {v} を利用できます。選択すると新機能を確認してインストールできます。",
        "Доступна версия {v}. Выберите, чтобы узнать, что нового, и установить её.",
        "Versi {v} tersedia. Pilih untuk melihat yang baru dan menginstalnya.",
    ],
    ["StephsCal updated", "StephsCal se actualizó", "StephsCal atualizado", "StephsCal 已更新", "StephsCal अपडेट हो गया", "StephsCal a été mis à jour", "StephsCal wurde aktualisiert", "StephsCal が更新されました", "StephsCal обновлён", "StephsCal telah diperbarui"],
    [
        "You now have version {v}. Select to see what's new.",
        "Ahora tienes la versión {v}. Selecciona para ver las novedades.",
        "Agora você tem a versão {v}. Selecione para ver as novidades.",
        "你现在使用的是版本 {v}。选择以查看新功能。",
        "अब आपके पास संस्करण {v} है। नया क्या है देखने के लिए चुनें।",
        "Vous avez maintenant la version {v}. Sélectionnez pour voir les nouveautés.",
        "Sie haben jetzt Version {v}. Auswählen, um die Neuerungen zu sehen.",
        "バージョン {v} になりました。選択すると新機能を確認できます。",
        "Теперь у вас версия {v}. Выберите, чтобы узнать, что нового.",
        "Sekarang Anda memakai versi {v}. Pilih untuk melihat yang baru.",
    ],
];

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn follows_the_setting_then_windows() {
        assert_eq!(language(Some(&json!({ "general": { "language": "ja" } }))), "ja");
        assert_eq!(language(Some(&json!({ "general": { "language": "pt-BR" } }))), "pt-BR");
        // "system", unknown and missing all fall back to Windows' language (a supported one).
        for v in [json!({ "general": { "language": "system" } }), json!({ "general": { "language": "xx" } }), json!({})] {
            assert!(LANGS.contains(&language(Some(&v))));
        }
    }

    #[test]
    fn maps_windows_language_ids() {
        assert_eq!(from_langid(0x0409), "en"); // en-US
        assert_eq!(from_langid(0x0809), "en"); // en-GB
        assert_eq!(from_langid(0x0416), "pt-BR");
        assert_eq!(from_langid(0x0816), "pt-BR"); // pt-PT: closest we have
        assert_eq!(from_langid(0x0804), "zh-CN");
        assert_eq!(from_langid(0x0411), "ja");
        assert_eq!(from_langid(0x0401), "en"); // Arabic: not yet
    }

    #[test]
    fn every_language_has_every_text_with_its_placeholder() {
        for row in TABLE {
            for cell in row {
                assert!(!cell.trim().is_empty());
                assert_eq!(cell.contains("{v}"), row[0].contains("{v}"), "{cell}");
            }
        }
        assert_eq!(tr("de", Text::RestartToUpdate, "1.2.0"), "Neu starten, um auf 1.2.0 zu aktualisieren");
        assert_eq!(tr("xx", Text::Quit, ""), "Quit StephsCal");
    }
}
