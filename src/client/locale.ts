import type {} from '@deepseek-ai/dsh-client-ui-slots'

export const NS = 'dsh-question-inbox'
export const LABELS = {
  en: {
    inbox: 'Question inbox', questionTag: 'Needs reply', planTag: 'Plan review', openSession: 'Open original session',
    answer: 'Answer questions', single: 'Single choice', multiple: 'Multiple choice', draft: 'Draft', close: 'Collapse',
    submit: 'Submit answers', skipEnd: 'Skip and submit', sending: 'Submitting…', saved: 'Sent',
    failed: 'Couldn’t submit your answers. Try again.', expired: 'This set of questions has ended or been replaced.',
    unavailable: 'Submission is temporarily unavailable. Please wait.',
    cancel: 'Dismiss all questions', confirmCancel: 'Confirm dismissal',
    justNow: 'Just now', minutes: '{count} min ago', hours: '{count} hr ago',
    enable: 'Enable Activity hub', upgrade: 'Update Activity hub', native: 'You can still respond in each original session.',
  },
  zh: {
    inbox: '侧栏待答复', questionTag: '待回答', planTag: '计划审阅', openSession: '打开来源会话',
    answer: '回答问题', single: '单选', multiple: '多选', draft: '有草稿', close: '收起',
    submit: '提交回答', skipEnd: '跳过并提交', sending: '正在提交…', saved: '已发送',
    failed: '提交失败，请重试。', expired: '这组问题已结束或已被替换。', unavailable: '暂时无法提交，请稍候。',
    cancel: '放弃整组问题', confirmCancel: '确认放弃',
    justNow: '刚刚', minutes: '{count} 分钟前', hours: '{count} 小时前',
    enable: '请启用「侧栏中控台」', upgrade: '请升级「侧栏中控台」', native: '仍可在各来源会话的原生卡片中答复。',
  },
  ja: {
    inbox: '回答待ち', questionTag: '回答待ち', planTag: '計画の確認', openSession: '元のセッションを開く',
    answer: '質問に回答', single: '単一選択', multiple: '複数選択', draft: '下書きあり', close: '折りたたむ',
    submit: '回答を送信', skipEnd: 'スキップして送信', sending: '送信中…', saved: '送信済み',
    failed: '送信できませんでした。もう一度お試しください。', expired: 'この質問は終了したか、別の質問に置き換えられました。',
    unavailable: '現在送信できません。しばらくお待ちください。', cancel: 'すべての質問への回答を中止', confirmCancel: '中止する',
    justNow: 'たった今', minutes: '{count} 分前', hours: '{count} 時間前',
    enable: 'アクティビティハブを有効にしてください', upgrade: 'アクティビティハブを更新してください', native: '元のセッションで引き続き回答できます。',
  },
  de: {
    inbox: 'Offene Fragen', questionTag: 'Antwort nötig', planTag: 'Planprüfung', openSession: 'Ursprüngliche Sitzung öffnen',
    answer: 'Fragen beantworten', single: 'Einfachauswahl', multiple: 'Mehrfachauswahl', draft: 'Entwurf', close: 'Einklappen',
    submit: 'Antworten senden', skipEnd: 'Überspringen und senden', sending: 'Wird gesendet…', saved: 'Gesendet',
    failed: 'Senden fehlgeschlagen. Versuchen Sie es erneut.', expired: 'Diese Fragerunde ist beendet oder wurde ersetzt.',
    unavailable: 'Senden ist gerade nicht möglich. Bitte warten Sie kurz.',
    cancel: 'Fragerunde abbrechen', confirmCancel: 'Abbruch bestätigen',
    justNow: 'Gerade eben', minutes: 'Vor {count} Min.', hours: 'Vor {count} Std.',
    enable: 'Aktivitätszentrale aktivieren', upgrade: 'Aktivitätszentrale aktualisieren', native: 'Sie können weiterhin in der ursprünglichen Sitzung antworten.',
  },
  es: {
    inbox: 'Preguntas pendientes', questionTag: 'Por responder', planTag: 'Revisar plan', openSession: 'Abrir sesión de origen',
    answer: 'Responder preguntas', single: 'Opción única', multiple: 'Selección múltiple', draft: 'Borrador', close: 'Contraer',
    submit: 'Enviar respuestas', skipEnd: 'Omitir y enviar', sending: 'Enviando…', saved: 'Enviado',
    failed: 'No se han podido enviar las respuestas. Inténtelo de nuevo.', expired: 'Este grupo de preguntas ha finalizado o se ha sustituido.',
    unavailable: 'No se puede enviar por ahora. Espere un momento.',
    cancel: 'Descartar todo el grupo', confirmCancel: 'Confirmar descarte',
    justNow: 'Ahora mismo', minutes: 'Hace {count} min', hours: 'Hace {count} h',
    enable: 'Active el Centro de actividad', upgrade: 'Actualice el Centro de actividad', native: 'Puede responder en la sesión de origen.',
  },
  fr: {
    inbox: 'Questions en attente', questionTag: 'À répondre', planTag: 'Revue du plan', openSession: 'Ouvrir la session d’origine',
    answer: 'Répondre aux questions', single: 'Choix unique', multiple: 'Choix multiple', draft: 'Brouillon', close: 'Réduire',
    submit: 'Envoyer les réponses', skipEnd: 'Passer et envoyer', sending: 'Envoi en cours…', saved: 'Envoyé',
    failed: 'Échec de l’envoi. Réessayez.', expired: 'Cette série de questions est terminée ou a été remplacée.',
    unavailable: 'L’envoi est temporairement indisponible. Veuillez patienter.',
    cancel: 'Abandonner toute la série', confirmCancel: 'Confirmer l’abandon',
    justNow: 'À l’instant', minutes: 'Il y a {count} min', hours: 'Il y a {count} h',
    enable: 'Activer le Centre d’activité', upgrade: 'Mettre à jour le Centre d’activité', native: 'Vous pouvez toujours répondre dans la session d’origine.',
  },
  pt: {
    inbox: 'Perguntas pendentes', questionTag: 'A responder', planTag: 'Revisar plano', openSession: 'Abrir sessão de origem',
    answer: 'Responder às perguntas', single: 'Escolha única', multiple: 'Seleção múltipla', draft: 'Rascunho', close: 'Recolher',
    submit: 'Enviar respostas', skipEnd: 'Pular e enviar', sending: 'Enviando…', saved: 'Enviado',
    failed: 'Não foi possível enviar as respostas. Tente novamente.', expired: 'Este grupo de perguntas foi encerrado ou substituído.',
    unavailable: 'Não é possível enviar agora. Aguarde um momento.',
    cancel: 'Descartar todas as perguntas', confirmCancel: 'Confirmar descarte',
    justNow: 'Agora mesmo', minutes: 'Há {count} min', hours: 'Há {count} h',
    enable: 'Ative a Central de atividades', upgrade: 'Atualize a Central de atividades', native: 'Você ainda pode responder na sessão de origem.',
  },
  ru: {
    inbox: 'Вопросы без ответа', questionTag: 'Нужен ответ', planTag: 'Проверка плана', openSession: 'Открыть исходный сеанс',
    answer: 'Ответить на вопросы', single: 'Один вариант', multiple: 'Несколько вариантов', draft: 'Черновик', close: 'Свернуть',
    submit: 'Отправить ответы', skipEnd: 'Пропустить и отправить', sending: 'Отправка…', saved: 'Отправлено',
    failed: 'Не удалось отправить ответы. Попробуйте ещё раз.', expired: 'Эта группа вопросов закрыта или заменена.',
    unavailable: 'Сейчас отправка недоступна. Подождите немного.',
    cancel: 'Отклонить все вопросы', confirmCancel: 'Подтвердить отказ',
    justNow: 'Только что', minutes: '{count} мин назад', hours: '{count} ч назад',
    enable: 'Включите Центр активности', upgrade: 'Обновите Центр активности', native: 'Ответить по-прежнему можно в исходном сеансе.',
  },
}

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    [NS]: keyof typeof LABELS.en
  }
}
