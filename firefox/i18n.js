const STRINGS = {
  en: {
    placeholder: 'Ask anything about this page…',
    page: 'Page', forms: 'Forms', screenshot: 'Screenshot',
    summarize: 'Summarize this page', summarizePrompt: 'Summarize this page in a few bullet points.',
    extractForms: 'Extract forms to Markdown',
    extractPrompt: 'Transcribe the forms on this page into organized Markdown (sections, fields, types, required flags and current values).',
    fillForm: 'Fill the form with my data', fillPrompt: 'Fill out the form on this page using my saved data. Leave out anything you do not know.',
    explainScreen: 'Explain what I am seeing', explainPrompt: 'Explain what is shown on the screen.',
    hello: 'Hi! I read the page you are on and answer about it.',
    noKey: 'Add an API key in Settings to start.', openSettings: 'Open settings',
    settings: 'Settings', history: 'History', newChat: 'New chat', fontSize: 'Font size', back: 'Back',
    provider: 'Provider', active: 'Active', apiKey: 'API key', model: 'Model', baseUrl: 'Base URL',
    loadModels: 'Load models', getKey: 'Get a key', loaded: 'models loaded', filterModels: 'Filter models…', stealth: 'Stealth mode', displayMode: 'Display mode', modeSide: 'Side panel', modePopup: 'Floating popup (below the icon)', modeHint: 'The side panel position (left or right) is set by the browser. Chrome/Edge: Settings → Appearance → side panel position. Firefox: sidebar menu → Move sidebar to right. The popup closes when you click the page, and an answer being written is interrupted.', shotMode: 'Screenshot capture', shotVisible: 'Visible area only', shotFull: 'Full page (scrolls, up to 8 images)', actions: 'Actions', run: 'Run', ran: 'Ran {n} action(s).', interrupted: 'answer interrupted when the panel was closed', save: 'Save', saved: 'Saved',
    systemPrompt: 'Extra instructions (optional)', profile: 'My data for filling forms (optional)',
    profileHint: 'Name, email, address, company… Sent to the AI only with your messages. Do not store passwords or card numbers.',
    maxChars: 'Max page characters sent', language: 'Language',
    keysLocal: 'Keys stay in this browser and are sent only to the provider you pick.',
    noForms: 'No form fields found on this page.',
    apply: 'Apply to page', applied: 'Filled {n} field(s).', notFilled: 'Not filled: {list}',
    copy: 'Copy', copied: 'Copied', stop: 'Stop', send: 'Send',
    restricted: 'The browser does not let extensions read this page (internal pages, stores, PDF viewer).',
    noAccess: 'No access to this page yet.', grant: 'Allow on all sites',
    emptyHistory: 'No conversations yet.', delete: 'Delete', clearAll: 'Clear all',
    truncated: 'page was truncated', model_: 'model', noModels: 'Configure a provider',
  },
  pt: {
    placeholder: 'Pergunte qualquer coisa sobre esta página…',
    page: 'Página', forms: 'Formulários', screenshot: 'Print',
    summarize: 'Resumir esta página', summarizePrompt: 'Resuma esta página em poucos tópicos.',
    extractForms: 'Extrair formulários em Markdown',
    extractPrompt: 'Transcreva os formulários desta página em Markdown organizado (seções, campos, tipos, obrigatórios e valores atuais).',
    fillForm: 'Preencher o formulário com meus dados', fillPrompt: 'Preencha o formulário desta página usando meus dados salvos. Deixe de fora o que você não souber.',
    explainScreen: 'Explicar o que estou vendo', explainPrompt: 'Explique o que aparece na tela.',
    hello: 'Oi! Eu leio a página em que você está e respondo sobre ela.',
    noKey: 'Adicione uma chave de API nas Configurações para começar.', openSettings: 'Abrir configurações',
    settings: 'Configurações', history: 'Histórico', newChat: 'Nova conversa', fontSize: 'Tamanho da fonte', back: 'Voltar',
    provider: 'Provedor', active: 'Ativo', apiKey: 'Chave de API', model: 'Modelo', baseUrl: 'URL base',
    loadModels: 'Carregar modelos', getKey: 'Obter chave', loaded: 'modelos carregados', filterModels: 'Filtrar modelos…', stealth: 'Modo furtivo', displayMode: 'Modo de exibição', modeSide: 'Painel lateral', modePopup: 'Janela suspensa (abaixo do ícone)', modeHint: 'A posição do painel lateral (esquerda ou direita) é definida pelo navegador. Chrome/Edge: Configurações → Aparência → posição do painel lateral. Firefox: menu da barra lateral → Mover barra lateral para a direita. A janela suspensa fecha ao clicar na página e interrompe a resposta que estiver sendo escrita.', shotMode: 'Captura de tela', shotVisible: 'Somente a área visível', shotFull: 'Página inteira (rola a página, até 8 imagens)', actions: 'Ações', run: 'Executar', ran: '{n} ação(ões) executada(s).', interrupted: 'resposta interrompida porque o painel foi fechado', save: 'Salvar', saved: 'Salvo',
    systemPrompt: 'Instruções extras (opcional)', profile: 'Meus dados para preencher formulários (opcional)',
    profileHint: 'Nome, e-mail, endereço, empresa… Enviado à IA só junto com suas mensagens. Não guarde senhas nem números de cartão.',
    maxChars: 'Máximo de caracteres da página', language: 'Idioma',
    keysLocal: 'As chaves ficam neste navegador e só são enviadas ao provedor escolhido.',
    noForms: 'Nenhum campo de formulário encontrado nesta página.',
    apply: 'Aplicar na página', applied: '{n} campo(s) preenchido(s).', notFilled: 'Não preenchidos: {list}',
    copy: 'Copiar', copied: 'Copiado', stop: 'Parar', send: 'Enviar',
    restricted: 'O navegador não deixa extensões lerem esta página (páginas internas, lojas, leitor de PDF).',
    noAccess: 'Ainda sem acesso a esta página.', grant: 'Permitir em todos os sites',
    emptyHistory: 'Nenhuma conversa ainda.', delete: 'Excluir', clearAll: 'Limpar tudo',
    truncated: 'página foi cortada', model_: 'modelo', noModels: 'Configure um provedor',
  },
  es: {
    placeholder: 'Pregunta lo que quieras sobre esta página…',
    page: 'Página', forms: 'Formularios', screenshot: 'Captura',
    summarize: 'Resumir esta página', summarizePrompt: 'Resume esta página en pocos puntos.',
    extractForms: 'Extraer formularios a Markdown',
    extractPrompt: 'Transcribe los formularios de esta página en Markdown organizado (secciones, campos, tipos, obligatorios y valores actuales).',
    fillForm: 'Rellenar el formulario con mis datos', fillPrompt: 'Rellena el formulario de esta página con mis datos guardados. Deja fuera lo que no sepas.',
    explainScreen: 'Explicar lo que veo', explainPrompt: 'Explica lo que aparece en la pantalla.',
    hello: '¡Hola! Leo la página en la que estás y respondo sobre ella.',
    noKey: 'Añade una clave de API en Ajustes para empezar.', openSettings: 'Abrir ajustes',
    settings: 'Ajustes', history: 'Historial', newChat: 'Nueva conversación', fontSize: 'Tamaño de fuente', back: 'Volver',
    provider: 'Proveedor', active: 'Activo', apiKey: 'Clave de API', model: 'Modelo', baseUrl: 'URL base',
    loadModels: 'Cargar modelos', getKey: 'Obtener clave', loaded: 'modelos cargados', filterModels: 'Filtrar modelos…', stealth: 'Modo sigiloso', displayMode: 'Modo de visualización', modeSide: 'Panel lateral', modePopup: 'Ventana flotante (debajo del icono)', modeHint: 'La posición del panel lateral (izquierda o derecha) la define el navegador. Chrome/Edge: Ajustes → Apariencia → posición del panel lateral. Firefox: menú de la barra lateral → Mover barra lateral a la derecha. La ventana flotante se cierra al hacer clic en la página e interrumpe la respuesta en curso.', shotMode: 'Captura de pantalla', shotVisible: 'Solo el área visible', shotFull: 'Página completa (se desplaza, hasta 8 imágenes)', actions: 'Acciones', run: 'Ejecutar', ran: '{n} acción(es) ejecutada(s).', interrupted: 'respuesta interrumpida porque se cerró el panel', save: 'Guardar', saved: 'Guardado',
    systemPrompt: 'Instrucciones adicionales (opcional)', profile: 'Mis datos para rellenar formularios (opcional)',
    profileHint: 'Nombre, correo, dirección, empresa… Se envía a la IA solo con tus mensajes. No guardes contraseñas ni números de tarjeta.',
    maxChars: 'Máximo de caracteres de la página', language: 'Idioma',
    keysLocal: 'Las claves se quedan en este navegador y solo se envían al proveedor que elijas.',
    noForms: 'No se encontraron campos de formulario en esta página.',
    apply: 'Aplicar en la página', applied: '{n} campo(s) rellenado(s).', notFilled: 'Sin rellenar: {list}',
    copy: 'Copiar', copied: 'Copiado', stop: 'Detener', send: 'Enviar',
    restricted: 'El navegador no permite que las extensiones lean esta página (páginas internas, tiendas, visor de PDF).',
    noAccess: 'Aún no hay acceso a esta página.', grant: 'Permitir en todos los sitios',
    emptyHistory: 'Aún no hay conversaciones.', delete: 'Eliminar', clearAll: 'Borrar todo',
    truncated: 'la página fue recortada', model_: 'modelo', noModels: 'Configura un proveedor',
  },
  fr: {
    placeholder: 'Posez une question sur cette page…',
    page: 'Page', forms: 'Formulaires', screenshot: 'Capture',
    summarize: 'Résumer cette page', summarizePrompt: 'Résume cette page en quelques points.',
    extractForms: 'Extraire les formulaires en Markdown',
    extractPrompt: 'Transcris les formulaires de cette page en Markdown organisé (sections, champs, types, champs obligatoires et valeurs actuelles).',
    fillForm: 'Remplir le formulaire avec mes données', fillPrompt: 'Remplis le formulaire de cette page avec mes données enregistrées. Laisse de côté ce que tu ne sais pas.',
    explainScreen: 'Expliquer ce que je vois', explainPrompt: 'Explique ce qui s’affiche à l’écran.',
    hello: 'Bonjour ! Je lis la page sur laquelle vous êtes et je réponds à vos questions.',
    noKey: 'Ajoutez une clé d’API dans les Paramètres pour commencer.', openSettings: 'Ouvrir les paramètres',
    settings: 'Paramètres', history: 'Historique', newChat: 'Nouvelle conversation', fontSize: 'Taille de police', back: 'Retour',
    provider: 'Fournisseur', active: 'Actif', apiKey: 'Clé d’API', model: 'Modèle', baseUrl: 'URL de base',
    loadModels: 'Charger les modèles', getKey: 'Obtenir une clé', loaded: 'modèles chargés', filterModels: 'Filtrer les modèles…', stealth: 'Mode furtif', displayMode: 'Mode d’affichage', modeSide: 'Panneau latéral', modePopup: 'Fenêtre flottante (sous l’icône)', modeHint: 'La position du panneau latéral (gauche ou droite) est définie par le navigateur. Chrome/Edge : Paramètres → Apparence → position du panneau latéral. Firefox : menu de la barre latérale → Déplacer la barre latérale à droite. La fenêtre flottante se ferme au clic sur la page et interrompt la réponse en cours.', shotMode: 'Capture d’écran', shotVisible: 'Zone visible uniquement', shotFull: 'Page entière (défile, jusqu’à 8 images)', actions: 'Actions', run: 'Exécuter', ran: '{n} action(s) exécutée(s).', interrupted: 'réponse interrompue car le panneau a été fermé', save: 'Enregistrer', saved: 'Enregistré',
    systemPrompt: 'Instructions supplémentaires (facultatif)', profile: 'Mes données pour remplir les formulaires (facultatif)',
    profileHint: 'Nom, e-mail, adresse, entreprise… Envoyé à l’IA uniquement avec vos messages. Ne stockez ni mots de passe ni numéros de carte.',
    maxChars: 'Nombre max. de caractères de la page', language: 'Langue',
    keysLocal: 'Les clés restent dans ce navigateur et ne sont envoyées qu’au fournisseur choisi.',
    noForms: 'Aucun champ de formulaire trouvé sur cette page.',
    apply: 'Appliquer à la page', applied: '{n} champ(s) rempli(s).', notFilled: 'Non remplis : {list}',
    copy: 'Copier', copied: 'Copié', stop: 'Arrêter', send: 'Envoyer',
    restricted: 'Le navigateur ne permet pas aux extensions de lire cette page (pages internes, boutiques, lecteur PDF).',
    noAccess: 'Pas encore d’accès à cette page.', grant: 'Autoriser sur tous les sites',
    emptyHistory: 'Aucune conversation pour le moment.', delete: 'Supprimer', clearAll: 'Tout effacer',
    truncated: 'la page a été tronquée', model_: 'modèle', noModels: 'Configurez un fournisseur',
  },
};

let lang = 'en';
export const LANGUAGES = { en: 'English', pt: 'Português (Brasil)', es: 'Español', fr: 'Français' };
export const LANGUAGE_NAMES_FOR_AI = { en: 'English', pt: 'Brazilian Portuguese', es: 'Spanish', fr: 'French' };

export function setLang(l) {
  const detected = (navigator.language || 'en').toLowerCase().slice(0, 2);
  lang = l && l !== 'auto' ? l : (detected in LANGUAGES ? detected : 'en');
}
export const getLang = () => lang;
export function t(key, vars = {}) {
  const s = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); el.setAttribute('aria-label', el.title); });
  root.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
}
