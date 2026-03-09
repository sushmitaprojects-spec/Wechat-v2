import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      "app_name": "WeChat",
      "search_placeholder": "Search messages...",
      "type_message": "Type a message...",
      "online": "Online",
      "recent_chats": "Recent Chats",
      "send": "Send",
      "image": "Image",
      "video": "Video",
      "audio": "Audio",
      "text": "Text"
    }
  },
  es: {
    translation: {
      "app_name": "WeChat",
      "search_placeholder": "Buscar mensajes...",
      "type_message": "Escribe un mensaje...",
      "online": "En línea",
      "recent_chats": "Chats recientes",
      "send": "Enviar",
      "image": "Imagen",
      "video": "Video",
      "audio": "Audio",
      "text": "Texto"
    }
  },
  hi: {
    translation: {
      "app_name": "वी-चैट",
      "search_placeholder": "संदेश खोजें...",
      "type_message": "एक संदेश लिखें...",
      "online": "ऑनलाइन",
      "recent_chats": "हालिया चैट",
      "send": "भेजें",
      "image": "छवि",
      "video": "वीडियो",
      "audio": "ऑडियो",
      "text": "पाठ"
    }
  }
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: "en",
    interpolation: {
      escapeValue: false
    }
  });

export default i18n;
