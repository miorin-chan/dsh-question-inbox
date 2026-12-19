import type {} from '@deepseek-ai/dsh-client-ui-slots'

export const NS = 'dsh-question-inbox'
export const LABELS = {
  en: {
    inbox: 'Question inbox', questionTag: 'Question', planTag: 'Plan review', openSession: 'Open original session',
    justNow: 'Just now', minutes: '{count} min ago', hours: '{count} hr ago',
    enable: 'Enable Activity hub', upgrade: 'Update Activity hub', native: 'You can still respond in each original session.',
  },
  zh: {
    inbox: '侧栏待答复', questionTag: '提问', planTag: '计划审阅', openSession: '打开来源会话',
    justNow: '刚刚', minutes: '{count} 分钟前', hours: '{count} 小时前',
    enable: '请启用「侧栏中控台」', upgrade: '请升级「侧栏中控台」', native: '仍可在各来源会话的原生卡片中答复。',
  },
  ja: {
    inbox: '回答待ち', questionTag: '質問', planTag: '計画の確認', openSession: '元のセッションを開く',
    justNow: 'たった今', minutes: '{count} 分前', hours: '{count} 時間前',
    enable: 'アクティビティハブを有効にしてください', upgrade: 'アクティビティハブを更新してください', native: '元のセッションで引き続き回答できます。',
  },
  de: {
    inbox: 'Offene Fragen', questionTag: 'Frage', planTag: 'Planprüfung', openSession: 'Ursprüngliche Sitzung öffnen',
    justNow: 'Gerade eben', minutes: 'Vor {count} Min.', hours: 'Vor {count} Std.',
    enable: 'Aktivitätszentrale aktivieren', upgrade: 'Aktivitätszentrale aktualisieren', native: 'Du kannst weiterhin in der ursprünglichen Sitzung antworten.',
  },
  es: {
    inbox: 'Preguntas pendientes', questionTag: 'Pregunta', planTag: 'Revisar plan', openSession: 'Abrir sesión de origen',
    justNow: 'Ahora mismo', minutes: 'Hace {count} min', hours: 'Hace {count} h',
    enable: 'Activa el Centro de actividad', upgrade: 'Actualiza el Centro de actividad', native: 'Puedes responder en la sesión de origen.',
  },
  fr: {
    inbox: 'Questions en attente', questionTag: 'Question', planTag: 'Revue du plan', openSession: 'Ouvrir la session d’origine',
    justNow: 'À l’instant', minutes: 'Il y a {count} min', hours: 'Il y a {count} h',
    enable: 'Activer le Centre d’activité', upgrade: 'Mettre à jour le Centre d’activité', native: 'Vous pouvez toujours répondre dans la session d’origine.',
  },
  pt: {
    inbox: 'Perguntas pendentes', questionTag: 'Pergunta', planTag: 'Revisar plano', openSession: 'Abrir sessão de origem',
    justNow: 'Agora mesmo', minutes: 'Há {count} min', hours: 'Há {count} h',
    enable: 'Ative a Central de atividades', upgrade: 'Atualize a Central de atividades', native: 'Você ainda pode responder na sessão de origem.',
  },
  ru: {
    inbox: 'Вопросы без ответа', questionTag: 'Вопрос', planTag: 'Проверка плана', openSession: 'Открыть исходный сеанс',
    justNow: 'Только что', minutes: '{count} мин назад', hours: '{count} ч назад',
    enable: 'Включите Центр активности', upgrade: 'Обновите Центр активности', native: 'Ответить по-прежнему можно в исходном сеансе.',
  },
}

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    [NS]: keyof typeof LABELS.en
  }
}
