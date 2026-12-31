import type { Texts } from './en';

const plural = (count: number, one: string, other: string) =>
  `${count} ${count === 1 ? one : other}`;

/** Spanish of Mexico, with "tú". */
export const es: Texts = {
  spoken: {
    radio: (checked) =>
      `botón de opción, ${checked ? 'seleccionado' : 'no seleccionado'}`,
    checkbox: (checked) => `casilla, ${checked ? 'marcada' : 'sin marcar'}`,
    expanded: 'abierto',
    busy: 'ocupado',
  },
  tabs: {
    discover: 'Descubrir',
    search: 'Buscar',
    saved: 'Guardados',
    settings: 'Configuración',
    label: (tab, place, count) => `${tab}, pestaña ${place} de ${count}`,
  },
  common: {
    tryAgain: 'Intentar de nuevo',
    retrySaving: 'Volver a guardar',
    retryLoading: 'Volver a cargar',
    retryRefresh: 'Volver a actualizar',
    refreshing: 'Actualizando…',
    loading: 'Cargando…',
    notLoaded: 'No se pudo cargar',
    close: 'Cerrar',
    done: 'Listo',
    continue: 'Continuar',
    backToDiscover: 'Volver a Descubrir',
    openPhoneSettings: 'Abrir la configuración del teléfono',
    retrySavingArea: 'Volver a guardar la zona',
    clearFilters: 'Quitar filtros',
    noFilterMatches: 'Ningún evento coincide con estos filtros.',
    events: (count) => plural(count, 'evento', 'eventos'),
    changeArea: (area) => `Cambiar de zona, ahora ${area}`,
    basedOnInterests: (names) => `Según tus intereses: ${names}`,
    previouslyLoaded: 'Se muestran eventos cargados antes.',
    demoList: 'Eventos de demostración. No son reales.',
    sampleCatalog: (date) => `Catálogo de muestra: ${date}.`,
    demoIntroduction:
      'Vas a ver eventos de demostración, creados para conocer la app. No son eventos reales.',
  },
  areas: {
    coacalco: { context: 'Municipio · Estado de México' },
    tultitlan: { context: 'Municipio · Estado de México' },
    'mexico-city': {
      name: 'Ciudad de México',
      context: 'Toda la ciudad · Todas las alcaldías',
    },
  },
  categories: {
    music: 'Música',
    market: 'Bazares',
    art: 'Arte',
    outdoors: 'Al aire libre',
  },
  dates: {
    any: 'Cualquier fecha',
    upcoming: 'Próximos',
    today: 'Hoy',
    tomorrow: 'Mañana',
    weekend: 'Este fin de semana',
    week: 'Esta semana',
    nextWeek: 'Próxima semana',
    custom: 'Elegir fecha',
  },
  prices: { any: 'Cualquier precio', free: 'Gratis', paid: 'De paga' },
  times: {
    any: 'Cualquier hora',
    morning: 'Por la mañana',
    afternoon: 'Por la tarde',
    evening: 'Al anochecer',
    night: 'Por la noche',
  },
  event: {
    dateUnknown: 'Fecha por confirmar',
    timeUnknown: 'Hora por confirmar',
    venueUnknown: 'Lugar por confirmar',
    priceUnknown: 'Precio por confirmar',
    cityTime: (time) => `${time} (hora de la Ciudad de México)`,
    from: (price) => `Desde ${price}`,
    cancelled: 'Cancelado',
    postponed: 'Pospuesto',
    ended: 'Terminado',
    datePassed: 'Ya pasó',
    noImage: 'Imagen no disponible',
    open: (title) => `Abrir ${title}`,
    save: (title) => `Guardar ${title}`,
    remove: (title) => `Quitar ${title} de Guardados`,
    saveButton: '♡ Guardar evento',
    removeButton: '♥ Guardado · Quitar',
    savingUnavailable: 'No se puede guardar',
    loadingSaved: 'Cargando tus guardados…',
    share: 'Evento de demostración de Mireqo: es imaginario, no real.',
  },
  lists: {
    offline:
      'No tienes conexión. Se muestran los eventos que ya se habían cargado, si los hay.',
    updating:
      'Actualizando resultados. Mientras llegan, se muestran los anteriores.',
    restart: 'Volver a empezar la lista',
    loadingMore: 'Cargando más eventos',
    retryMore: 'Volver a cargar más',
    loadMore: 'Cargar más eventos',
    end: 'Ya viste todos los eventos de esta lista.',
    refresh: 'Actualizar eventos',
  },
  filters: {
    title: 'Filtros',
    counted: (count) => `Filtros (${count})`,
    close: 'Cerrar filtros sin aplicar',
    remove: (filter) => `Quitar filtro: ${filter}`,
    datePassed: 'La fecha que elegiste ya pasó, así que se quitó.',
    date: 'Fecha',
    dateChoice: (date) => `Fecha: ${date}`,
    category: 'Categoría',
    categoryChoice: (category) => `Categoría: ${category}`,
    price: 'Precio',
    priceChoice: (price) => `Precio: ${price}`,
    time: 'Hora del día',
    timeChoice: (time) => `Hora: ${time}`,
    calendarLater:
      'El calendario estará disponible cuando se carguen los eventos.',
    chooseDay: 'Elige un día.',
    chooseLaterDay: (day) =>
      `${day}. Elige un día posterior para formar un periodo.`,
    reset: 'Restablecer',
    apply: 'Aplicar filtros',
    previousMonth: 'Mes anterior',
    nextMonth: 'Mes siguiente',
    weekdays: ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'],
  },
  discover: {
    title: 'Descubrir',
    subtitle: 'Más cerca de lo que está pasando.',
    offline:
      'No tienes conexión. Los eventos que ya se cargaron siguen disponibles mientras la app esté abierta.',
    snapshotFrom: (_isoDate, date) => `Se muestran los eventos del ${date}.`,
    demoTitle: 'Eventos de demostración',
    demo: 'Son eventos imaginarios, no reales.',
    categories: 'Encuentra tu plan',
    browse: (category) => `Explorar ${category}`,
    chooseInterests: 'Elegir intereses',
    editInterests: (names) => `Cambiar intereses: ${names}`,
    preparing: 'Preparando Descubrir',
    changeArea: 'Cambiar de zona',
    resetDate: 'Quitar la fecha',
    resetToUpcoming: 'Quitar la fecha y ver los próximos',
    today: 'Eventos de hoy',
    weekend: 'Este fin de semana',
    free: 'Eventos gratis',
    music: 'Música',
    recommended: 'Recomendado para ti',
    allUpcoming: 'Todos los próximos eventos',
    all: 'Todos los eventos',
    recommendations: 'recomendaciones',
    seeAllEvents: 'Ver todos los eventos',
    seeAll: (section) => `Ver todo: ${section}`,
    loading: (section) => `Cargando: ${section}`,
    retry: (section) => `Volver a cargar: ${section}`,
    updating:
      'Actualizando esta sección. Mientras llegan los nuevos resultados, se muestran los anteriores.',
    refresh: 'Actualizar Descubrir',
    empty:
      'No hay eventos en esta zona y fecha. Prueba con otra fecha u otra zona.',
  },
  eventList: {
    invalid:
      'Esta lista de eventos ya no está disponible. Elige otra en Descubrir.',
    selectedArea: 'Zona elegida',
    browsingDate: (date) => `Fecha de consulta: ${date}`,
    loading: 'Cargando eventos',
    empty:
      'No hay eventos en esta lista. Vuelve a Descubrir para elegir otra fecha, categoría o zona.',
    chooseAnother: 'Elegir otra lista',
  },
  search: {
    title: 'Buscar',
    field: 'Buscar eventos',
    placeholder: 'Eventos, artistas, lugares...',
    clear: 'Borrar búsqueda',
    tooShort: 'Escribe al menos 2 letras o números para buscar.',
    retryRecent: 'Volver a intentarlo',
    offline: 'No tienes conexión. Para buscar necesitas internet.',
    found: (events, query) => `${events} con “${query}”`,
    noneFound: 'No se encontraron eventos',
    noMatches: (query) => `No encontramos eventos con “${query}”.`,
    changeFilters: 'Prueba con otras fechas o quita algunos filtros.',
    changeQuery: 'Prueba con otras palabras u otra zona.',
    again: 'Buscar de nuevo',
    searching: 'Buscando eventos',
    suggestions: 'Sugerencias',
    recentSearch: 'Búsqueda reciente',
    suggestedSearch: (query) => `Búsqueda sugerida: ${query}`,
    categoryFilter: 'Filtro de categoría',
    suggestedCategory: (category) => `Categoría sugerida: ${category}`,
    recent: 'Recientes',
    clearAll: 'Borrar todo',
    clearAllRecent: 'Borrar todas las búsquedas recientes',
    searchFor: (query) => `Buscar ${query}`,
    removeRecent: (query) => `Quitar ${query} de las búsquedas recientes`,
    browse: 'Explorar por categoría',
    showCategory: (category) => `Mostrar eventos: ${category}`,
  },
  calendar: {
    add: 'Agregar al calendario',
    explained:
      'Abre el calendario de tu teléfono. Si el evento cambia después, ahí no se actualiza.',
    demoTitle: (title) => `Demo · ${title}`,
  },
  details: {
    invalidLink:
      'Este enlace no lleva a ningún evento. Elige un evento en Descubrir.',
    back: 'Atrás',
    share: 'Compartir evento',
    actionFailed: 'No se pudo abrir. Inténtalo de nuevo.',
    gone: 'Este evento ya no está en el catálogo. Vuelve a Descubrir para elegir otro.',
    notLoaded:
      'No se pudo cargar este evento. Puede que el catálogo no esté disponible. Inténtalo de nuevo.',
    savedStillHere: 'No hay detalles actuales. Tu evento guardado sigue aquí.',
    lastKnownShown:
      'Este evento ya no está en el catálogo. Se muestra la última información conocida.',
    notRefreshed:
      'No se pudieron actualizar los detalles del evento. Se muestra la última información conocida, si la hay.',
    demo: (area) => `Evento de demostración · ${area}. Es imaginario, no real.`,
    loading: 'Cargando los detalles del evento',
    loadingFull: 'Cargando todos los detalles',
    offline: 'No tienes conexión.',
    // A time ends with "p.m.", so it never stands before a period.
    lastKnownDetails: (refreshed) =>
      `Últimos detalles conocidos (actualizados el ${refreshed}).`,
    lastKnownSummary: (captured) =>
      `Solo hay un resumen (del ${captured}). Los detalles completos no se han cargado.`,
    refreshed: (moment) => `Detalles actualizados el ${moment}`,
    cancelled: 'Cancelado · Este evento se canceló.',
    postponed:
      'Pospuesto · Revisa la información más reciente antes de hacer planes.',
    ended: 'Terminado · Ya pasó la hora de cierre de este evento.',
    datePassed:
      'Ya pasó · El día del evento ya pasó; no se sabe a qué hora terminaba.',
    ends: (moment) => `Termina el ${moment}`,
    endUnknown: 'Sin hora de cierre',
    location: 'Ubicación',
    viewLocation: 'Ver ubicación · abre mapas',
    about: 'Sobre este evento',
    showLess: 'Mostrar menos',
    showMore: 'Mostrar más',
    missing:
      'La descripción completa, la hora de cierre y la dirección no se han descargado. Actualiza cuando tengas conexión.',
    refresh: 'Actualizar detalles',
    demoLink:
      'Es solo una página de ejemplo. Se abre fuera de Mireqo; no se venden boletos.',
    openDemoLink: 'Abrir página de ejemplo',
  },
  saved: {
    title: 'Guardados',
    subtitle: 'Tu lista personal, guardada en este dispositivo.',
    past: 'Pasados',
    upcoming: 'Próximos',
    loading: 'Cargando eventos guardados',
    notRefreshed: (count) =>
      count === 1
        ? 'No se pudo actualizar 1 evento guardado.'
        : `No se pudieron actualizar ${count} eventos guardados.`,
    someMissing: 'Algunos eventos no tienen detalles actuales.',
    kept: 'Se conservó lo que tenías guardado.',
    unreadable: (count) =>
      `${count === 1 ? '1 evento guardado no se pudo leer y no se puede mostrar.' : `${count} eventos guardados no se pudieron leer y no se pueden mostrar.`} No se borró nada de este dispositivo.`,
    offline:
      'No tienes conexión. Los eventos guardados muestran la última información que hay en este dispositivo.',
    offerReminders: '¿Quieres un recordatorio antes de tus eventos guardados?',
    turnOn: 'Activar',
    notNow: 'Ahora no',
    empty: 'Ten algo que esperar con ganas. Guarda eventos mientras exploras.',
    explore: 'Ir a Descubrir',
    noPast: 'No tienes eventos guardados que ya hayan pasado.',
    noUpcoming: 'No tienes próximos eventos guardados.',
    refresh: 'Actualizar guardados',
    lastKnown: 'Últimos detalles conocidos',
    summaryOnly: 'Solo resumen',
  },
  location: {
    restoring: 'Cargando tu zona',
    close: 'Cerrar la selección de zona',
    sheetTitle: 'Un cambio de aires.',
    firstTitle: 'Lo bueno\nestá cerca.',
    onboardingTitle: '¿Qué zona quieres explorar?',
    explanation:
      'Elige una zona para explorar. No necesitas cuenta ni permiso de ubicación.',
    question: '¿A DÓNDE VAMOS?',
    loading: 'Cargando las zonas',
    retry: 'Volver a cargar las zonas',
    choose: (area, context) => `Elegir ${area}, ${context}`,
    demoTitle: 'Un primer vistazo a Mireqo',
    use: 'Usar mi ubicación',
    finding: 'Buscando tu zona…',
    useExplanation:
      'Encuentra la zona en la que estás. Tu ubicación no sale de este teléfono.',
    outside: (area, distance) =>
      `Estás fuera de las zonas que cubre Mireqo. La más cercana es ${area}, ${distance}.`,
    lessThanOneKilometer: 'a menos de 1 km',
    kilometers: (distance) => `a unos ${distance} km`,
    explore: (area) => `Explorar ${area}`,
    openSettings: 'Abrir Configuración',
    notFound:
      'No pudimos encontrar tu ubicación. Inténtalo de nuevo o elige una zona de la lista.',
    notAllowed: 'Mireqo no puede ver tu ubicación. Elige una zona de la lista.',
  },
  interests: {
    title: '¿Qué te gusta?',
    explanation: 'Elige lo que quieras. También verás todo lo demás.',
    skip: 'Omitir',
  },
  welcome: {
    title: 'Descubre qué hacer',
    explanation:
      'Encuentra música, bazares, arte y eventos al aire libre en la zona que elijas.',
    start: 'Comenzar',
  },
  notFound: {
    title: 'Este enlace no funciona',
    explanation: 'Puede estar incompleto, o la página ya no está en Mireqo.',
    goToDiscover: 'Ir a Descubrir',
  },
  settings: {
    title: 'Configuración',
    discovery: 'Descubrir',
    location: 'Zona',
    chooseArea: 'Elegir una zona',
    interests: 'Intereses',
    noInterests: 'Ninguno',
    appearance: 'Apariencia',
    system: 'Como el sistema',
    light: 'Clara',
    dark: 'Oscura',
    notifications: 'Notificaciones',
    on: 'Activados',
    off: 'Desactivados',
    allowNotifications: 'Permitir notificaciones',
    remindMe: 'Cuándo recordarme',
    aboutHeading: 'Información',
  },
  reminders: {
    title: 'Recordatorios de eventos',
    dayBefore: '1 día antes',
    onDay: 'El mismo día',
    hoursBefore: '2 horas antes',
    demo: 'Evento de demostración',
    blocked:
      'Tu teléfono no permite las notificaciones de Mireqo, así que no aparecerá ningún recordatorio.',
    notYetAllowed:
      'Tu teléfono todavía no permite las notificaciones de Mireqo, así que no aparecerá ningún recordatorio.',
    notScheduled:
      'No se pudieron programar los recordatorios. Mireqo lo intentará de nuevo la próxima vez que lo abras.',
    notRemoved:
      'No se pudieron quitar los recordatorios. Mireqo lo intentará de nuevo la próxima vez que lo abras.',
    settingsFailed:
      'No se pudo abrir la configuración de tu teléfono. Ábrela tú y permite las notificaciones de Mireqo.',
  },
  about: {
    title: 'Acerca de Mireqo',
    purpose: 'Mireqo te ayuda a encontrar eventos en la zona que elijas.',
    privacyTitle: 'Privacidad',
    privacy: [
      'Mireqo no tiene cuentas. Tu zona, intereses, apariencia, búsquedas recientes y eventos guardados se quedan en este teléfono, y pueden incluirse en sus copias de seguridad.',
      'Para mostrar eventos, la app envía al servidor de Mireqo la zona, las fechas, los filtros y las palabras que buscas, y qué eventos abres o tienes guardados cuando los actualiza. Los intereses se envían como un filtro de categorías, sin nada que diga quién eres.',
      'Mireqo usa la ubicación de tu teléfono solo cuando tocas Usar mi ubicación, para encontrar la zona en la que estás. La ubicación no se guarda ni se envía al servidor de Mireqo. Las indicaciones para llegar, los enlaces de eventos y las opciones de compartir y de agregar al calendario abren otras apps o sitios web, que tienen sus propias reglas. Las imágenes de los eventos también pueden cargarse desde otros sitios web.',
      'Si activas los recordatorios, se programan en este teléfono y pueden mostrar el nombre de un evento en la pantalla de bloqueo. Mientras están activados, Mireqo también actualiza los eventos guardados que empiezan pronto cuando lo abres.',
    ],
    boundaries: (source) =>
      `Límites de las zonas: ${source}, simplificados por Mireqo.`,
    version: (version) => `Versión ${version}`,
  },
  problems: {
    listOutdated:
      'Esta lista ya no está al día. Actualízala para volver a cargarla.',
    unreachable: 'No pudimos cargar los eventos. Inténtalo de nuevo.',
    catalog: 'No se pudo cargar el catálogo. Inténtalo de nuevo.',
    retryPreferences: 'Volver a intentarlo',
    areaNotSaved:
      'Tu zona cambió, pero no se pudo guardar para la próxima vez. Vuelve a guardarla.',
    areaNotRestored: 'No se pudo recuperar tu zona. Inténtalo de nuevo.',
    appearanceNotSaved:
      'No se pudo guardar la apariencia para la próxima vez. Por ahora sigue aplicada.',
    appearanceNotRestored:
      'No se pudo recuperar la apariencia. Si eliges otra, se aplicará mientras la app esté abierta.',
    interestsNotSaved:
      'No se pudieron guardar tus intereses para la próxima vez. Por ahora siguen aplicados.',
    interestsNotRestored:
      'No se pudieron recuperar tus intereses. Los que elijas se aplicarán mientras la app esté abierta.',
    recentNotSaved:
      'No se pudieron guardar tus búsquedas recientes para la próxima vez. Vuelve a guardarlas.',
    recentNotRestored:
      'No se pudieron recuperar tus búsquedas recientes. Aun así puedes buscar.',
    reminderNotSaved:
      'No se pudo guardar tu elección de recordatorio para la próxima vez. Por ahora sigue aplicada.',
    reminderNotRestored:
      'No se pudo recuperar tu elección de recordatorio. Si eliges otra, se aplicará mientras la app esté abierta.',
    savedNotStored:
      'No se pudo guardar parte de tu información. Vuelve a guardarla.',
    savedNotRestored:
      'No se pudieron recuperar tus eventos guardados. Vuelve a cargarlos.',
  },
};
