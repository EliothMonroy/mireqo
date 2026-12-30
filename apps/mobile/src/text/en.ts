const plural = (count: number, one: string, other: string) =>
  `${count} ${count === 1 ? one : other}`;

export const en = {
  // What React Native says itself; see ui/spoken.
  spoken: {
    radio: (checked: boolean) =>
      `radio button, ${checked ? 'checked' : 'unchecked'}`,
    checkbox: (checked: boolean) =>
      `checkbox, ${checked ? 'checked' : 'unchecked'}`,
    expanded: 'expanded',
    busy: 'busy',
  },
  tabs: {
    discover: 'Discover',
    search: 'Search',
    saved: 'Saved',
    settings: 'Settings',
    // For VoiceOver; Android says the place of a tab by itself.
    label: (tab: string, place: number, count: number) =>
      `${tab}, tab, ${place} of ${count}`,
  },
  // Used on more than one screen.
  common: {
    tryAgain: 'Try again',
    retrySaving: 'Retry saving',
    retryLoading: 'Retry loading',
    retryRefresh: 'Retry refresh',
    refreshing: 'Refreshing…',
    loading: 'Loading…',
    notLoaded: 'Could not be loaded',
    close: 'Close',
    done: 'Done',
    continue: 'Continue',
    backToDiscover: 'Back to Discover',
    openPhoneSettings: 'Open phone settings',
    retrySavingArea: 'Retry saving area',
    clearFilters: 'Clear filters',
    noFilterMatches: 'No events match these filters.',
    events: (count: number) => plural(count, 'event', 'events'),
    changeArea: (area: string) => `Change area, currently ${area}`,
    basedOnInterests: (names: string) => `Based on your interests: ${names}`,
    previouslyLoaded: 'Showing previously loaded events.',
    demoList: 'Demo events. These are not real listings.',
    sampleCatalog: (date: string) => `Sample catalog: ${date}.`,
    demoIntroduction:
      'You’ll be browsing demonstration events, created to explore the experience. These are not real event listings.',
  },
  // The server names areas and categories in English. A translation goes by the
  // ID of the area; what is missing here is shown as the server sent it.
  areas: {} as Partial<Record<string, { name?: string; context: string }>>,
  categories: {
    music: 'Music',
    market: 'Market',
    art: 'Art',
    outdoors: 'Outdoors',
  },
  dates: {
    any: 'Any date',
    upcoming: 'Upcoming',
    today: 'Today',
    tomorrow: 'Tomorrow',
    weekend: 'This Weekend',
    week: 'This Week',
    nextWeek: 'Next Week',
    custom: 'Custom date',
  },
  prices: { any: 'Any price', free: 'Free', paid: 'Paid' },
  times: {
    any: 'Any time',
    morning: 'Morning',
    afternoon: 'Afternoon',
    evening: 'Evening',
    night: 'Night',
  },
  event: {
    dateUnknown: 'Date to be announced',
    timeUnknown: 'Time to be announced',
    venueUnknown: 'Venue to be announced',
    priceUnknown: 'Price to be announced',
    cityTime: (time: string) => `${time} (Mexico City time)`,
    from: (price: string) => `From ${price}`,
    cancelled: 'Cancelled',
    postponed: 'Postponed',
    ended: 'Ended',
    datePassed: 'Date passed',
    noImage: 'Event image unavailable',
    open: (title: string) => `Open ${title}`,
    save: (title: string) => `Save ${title}`,
    remove: (title: string) => `Remove ${title} from Saved`,
    saveButton: '♡ Save event',
    removeButton: '♥ Saved · Remove',
    savingUnavailable: 'Saving is not available',
    loadingSaved: 'Loading saved state…',
    share: 'Mireqo demo event — imagined, not a real listing.',
  },
  lists: {
    offline:
      'You’re offline. Showing events loaded earlier in this session, when available.',
    updating:
      'Updating results. Showing the previous browsing snapshot until fresh results arrive.',
    restart: 'Restart list',
    loadingMore: 'Loading more events',
    retryMore: 'Retry loading more',
    loadMore: 'Load more events',
    end: 'You’ve explored this selection.',
    refresh: 'Refresh events',
  },
  filters: {
    title: 'Filters',
    counted: (count: number) => `Filters (${count})`,
    close: 'Close filters without applying',
    remove: (filter: string) => `Remove filter: ${filter}`,
    datePassed: 'The date you chose has passed, so it was removed.',
    date: 'Date',
    dateChoice: (date: string) => `Date: ${date}`,
    category: 'Category',
    categoryChoice: (category: string) => `Category: ${category}`,
    price: 'Price',
    priceChoice: (price: string) => `Price: ${price}`,
    time: 'Time of day',
    timeChoice: (time: string) => `Time: ${time}`,
    calendarLater: 'The calendar is available once events have loaded.',
    chooseDay: 'Choose a day.',
    chooseLaterDay: (day: string) =>
      `${day}. Choose a later day to make a range.`,
    reset: 'Reset',
    apply: 'Apply filters',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    // From Monday on.
    weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  },
  discover: {
    title: 'Discover',
    subtitle: 'A little closer to what’s on.',
    offline:
      'You’re offline. Previously loaded events remain available in this session.',
    // The same day as YYYY-MM-DD and as people write it.
    snapshotFrom: (isoDate: string, _date: string) =>
      `Showing the browsing snapshot from ${isoDate}.`,
    demoTitle: 'Demo events',
    demo: 'These are imagined events, not real listings.',
    categories: 'Find your kind of day',
    browse: (category: string) => `Browse ${category}`,
    chooseInterests: 'Choose interests',
    editInterests: (names: string) => `Edit interests: ${names}`,
    preparing: 'Preparing discovery',
    changeArea: 'Change area',
    resetDate: 'Reset date',
    resetToUpcoming: 'Reset date to upcoming',
    today: 'Happening Today',
    weekend: 'This Weekend',
    free: 'Free Events',
    music: 'Music',
    recommended: 'Recommended For You',
    allUpcoming: 'All upcoming events',
    all: 'All events',
    // Name a section inside the labels below.
    recommendations: 'recommendations',
    seeAllEvents: 'See all events',
    seeAll: (section: string) => `See all ${section}`,
    loading: (section: string) => `Loading ${section}`,
    retry: (section: string) => `Retry ${section}`,
    updating:
      'Updating this section. Showing the previous browsing snapshot until fresh results arrive.',
    refresh: 'Refresh discovery',
    empty: 'No events match this area and date. Try another date or area.',
  },
  eventList: {
    invalid:
      'This event selection is no longer available. Choose a new selection from Discover.',
    selectedArea: 'Selected area',
    browsingDate: (date: string) => `Browsing date ${date}`,
    loading: 'Loading events',
    empty:
      'No events match this selection. Return to Discover to choose another date, category or area.',
    chooseAnother: 'Choose another selection',
  },
  search: {
    title: 'Search',
    field: 'Search events',
    placeholder: 'Search events, artists, venues...',
    clear: 'Clear search',
    tooShort: 'Enter at least 2 letters or numbers to search.',
    retryRecent: 'Retry recent searches',
    offline: 'You’re offline. Searching needs a connection.',
    found: (events: string, query: string) => `${events} for “${query}”`,
    noneFound: 'No events found',
    noMatches: (query: string) =>
      `We couldn’t find events matching “${query}”.`,
    changeFilters: 'Try changing your dates or removing some filters.',
    changeQuery: 'Try another search term or area.',
    again: 'Search again',
    searching: 'Searching events',
    suggestions: 'Suggestions',
    recentSearch: 'Recent search',
    suggestedSearch: (query: string) => `Suggested search: ${query}`,
    categoryFilter: 'Category filter',
    suggestedCategory: (category: string) => `Suggested category: ${category}`,
    recent: 'Recent',
    clearAll: 'Clear all',
    clearAllRecent: 'Clear all recent searches',
    searchFor: (query: string) => `Search for ${query}`,
    removeRecent: (query: string) => `Remove ${query} from recent searches`,
    browse: 'Browse by category',
    showCategory: (category: string) => `Show ${category} events`,
  },
  calendar: {
    add: 'Add to calendar',
    explained:
      'Opens your phone’s calendar. If the event changes later, it does not change there.',
    demoTitle: (title: string) => `Demo · ${title}`,
  },
  details: {
    invalidLink: 'This event link is invalid. Choose an event from Discover.',
    back: 'Back',
    share: 'Share event',
    actionFailed: 'This action could not be opened. Please try again.',
    gone: 'This event is no longer available in the catalog. Return to Discover to choose another event.',
    notLoaded:
      'This event could not be loaded. The catalog may be offline. Try again.',
    savedStillHere:
      'Current details are unavailable. Your saved event is still here.',
    lastKnownShown:
      'This event is no longer in the catalog. Its last-known information is shown.',
    notRefreshed:
      'Could not refresh event details. Last-known information is shown when available.',
    demo: (area: string) =>
      `Demo event · ${area}. Imagined, not a real listing.`,
    loading: 'Loading event details',
    loadingFull: 'Loading full details',
    offline: 'You’re offline.',
    lastKnownDetails: (refreshed: string) =>
      `Last-known details. Details last refreshed ${refreshed}.`,
    lastKnownSummary: (captured: string) =>
      `Last-known summary only. Summary from ${captured}; full details have not been loaded.`,
    refreshed: (moment: string) => `Details refreshed ${moment}`,
    cancelled: 'Cancelled · This event has been cancelled.',
    postponed:
      'Postponed · Check the latest event information before making plans.',
    ended: 'Ended · This event’s known end time has passed.',
    datePassed:
      'Date passed · The event’s local calendar day has passed; its end time is unknown.',
    ends: (moment: string) => `Ends ${moment}`,
    endUnknown: 'End time not provided',
    location: 'Location',
    viewLocation: 'View location · opens maps',
    about: 'About this event',
    showLess: 'Show less',
    showMore: 'Show more',
    missing:
      'Full description, end time and address have not been downloaded. Refresh when connected.',
    refresh: 'Refresh details',
    demoLink:
      'Example destination only. Opens outside Mireqo; no tickets are sold.',
    openDemoLink: 'Open demo page',
  },
  saved: {
    title: 'Saved',
    subtitle: 'Your personal shortlist, stored on this device.',
    past: 'Past',
    upcoming: 'Upcoming',
    loading: 'Loading saved events',
    notRefreshed: (count: number) =>
      `${plural(count, 'saved event', 'saved events')} could not be refreshed.`,
    someMissing: 'Current details are unavailable for some events.',
    kept: 'Your saved snapshots were kept.',
    unreadable: (count: number) =>
      `${plural(count, 'saved event', 'saved events')} could not be read and cannot be shown. Nothing was deleted from this device.`,
    offline:
      'You’re offline. Saved events show last-known information stored on this device.',
    offerReminders: 'Want a reminder before your saved events?',
    turnOn: 'Turn on',
    notNow: 'Not now',
    empty: 'Keep something to look forward to. Save events as you explore.',
    explore: 'Explore Discover',
    noPast: 'No past saved events.',
    noUpcoming: 'No upcoming saved events.',
    refresh: 'Refresh saved details',
    lastKnown: 'Last-known details',
    summaryOnly: 'Summary only',
  },
  location: {
    restoring: 'Restoring your area',
    close: 'Close area selection',
    sheetTitle: 'A change of scene.',
    firstTitle: 'Good things\nare close by.',
    onboardingTitle: 'Where do you want to explore?',
    explanation:
      'Choose an area to explore. No account or location permission needed.',
    question: 'WHERE SHALL WE GO?',
    loading: 'Loading supported areas',
    retry: 'Try loading areas again',
    choose: (area: string, context: string) => `Choose ${area}, ${context}`,
    demoTitle: 'A first look at Mireqo',
    use: 'Use My Location',
    finding: 'Finding your area…',
    useExplanation:
      'Finds the area you are in. Your location stays on this phone.',
    outside: (area: string, distance: string) =>
      `You’re outside the areas Mireqo covers. The closest is ${area}, ${distance}.`,
    lessThanOneKilometer: 'less than 1 km away',
    kilometers: (distance: string) => `about ${distance} km away`,
    explore: (area: string) => `Explore ${area}`,
    openSettings: 'Open Settings',
    notFound:
      'We couldn’t find your location. Try again, or choose an area below.',
    notAllowed: 'Mireqo can’t see your location. Choose an area below instead.',
  },
  interests: {
    title: 'What are you into?',
    explanation: 'Pick any number. You will still see everything else.',
    skip: 'Skip',
  },
  welcome: {
    title: 'Discover something to do',
    explanation:
      'Find music, markets, art and outdoor events in the area you choose.',
    start: 'Get Started',
  },
  notFound: {
    title: 'This link doesn’t work',
    explanation: 'It may be incomplete, or the page is no longer in Mireqo.',
    goToDiscover: 'Go to Discover',
  },
  settings: {
    title: 'Settings',
    discovery: 'Discovery',
    location: 'Location',
    chooseArea: 'Choose an area',
    interests: 'Interests',
    noInterests: 'None chosen',
    appearance: 'Appearance',
    system: 'System default',
    light: 'Light',
    dark: 'Dark',
    notifications: 'Notifications',
    on: 'On',
    off: 'Off',
    allowNotifications: 'Allow notifications',
    remindMe: 'Remind me',
    aboutHeading: 'About',
  },
  reminders: {
    title: 'Event reminders',
    dayBefore: '1 day before',
    onDay: 'On the day',
    hoursBefore: '2 hours before',
    demo: 'Demonstration event',
    blocked:
      'Your phone does not allow notifications from Mireqo, so no reminder will appear.',
    notYetAllowed:
      'Your phone does not allow notifications from Mireqo yet, so no reminder will appear.',
    notScheduled:
      'Reminders could not be scheduled. Mireqo will try again when you next open it.',
    notRemoved:
      'Reminders could not be removed. Mireqo will try again when you next open it.',
    settingsFailed:
      'Your phone’s settings could not be opened. Open them yourself and allow notifications for Mireqo.',
  },
  about: {
    title: 'About Mireqo',
    purpose: 'Mireqo helps you find events in the area you choose.',
    privacyTitle: 'Privacy',
    // Review when real event sources are added.
    privacy: [
      "Mireqo has no accounts. Your area, interests, appearance, recent searches and saved events are kept on this phone, and may be included in your phone's own backups.",
      "To show events, the app sends Mireqo's server the area, dates, filters and words you search for, and which events you open or have saved when it updates them. Interests are sent as a category filter, without anything that says who you are.",
      "Mireqo uses your phone's location only when you tap Use My Location, to find the area you are in. The location is not stored and not sent to Mireqo's server. Directions, event links, sharing and Add to calendar open other apps or websites, which have their own rules. Event pictures can load from other websites too.",
      "If you turn on reminders, they are scheduled on this phone and can show an event's name on your lock screen. While they are on, Mireqo also updates the saved events that start soon when you open it.",
    ],
    boundaries: (source: string) =>
      `Area boundaries: ${source}, simplified by Mireqo.`,
    version: (version: string) => `Version ${version}`,
  },
  // What could not be loaded or stored.
  problems: {
    listOutdated: 'This list is out of date. Refresh to load it again.',
    unreachable: 'We could not reach the event catalog. Please try again.',
    catalog: 'The catalog could not be loaded. Please try again.',
    retryPreferences: 'Retry local preferences',
    areaNotSaved:
      'Your area changed, but could not be saved for next time. Retry saving.',
    areaNotRestored:
      'Your area could not be restored. Try again to open local preferences.',
    appearanceNotSaved:
      'Your appearance could not be saved for next time. It still applies now.',
    appearanceNotRestored:
      'Your appearance could not be restored. A new choice applies while the app is open.',
    interestsNotSaved:
      'Your interests could not be saved for next time. They still apply now.',
    interestsNotRestored:
      'Your interests could not be restored. New choices apply while the app is open.',
    recentNotSaved:
      'Your recent searches could not be saved for next time. Retry saving.',
    recentNotRestored:
      'Your recent searches could not be restored. You can still search.',
    reminderNotSaved:
      'Your reminder choice could not be saved for next time. It still applies now.',
    reminderNotRestored:
      'Your reminder choice could not be restored. A new choice applies while the app is open.',
    savedNotStored: 'Some saved information could not be stored. Retry saving.',
    savedNotRestored: 'Saved events could not be restored. Retry loading.',
  },
};
/** Another language has exactly the same texts, or the type check fails. */
export type Texts = typeof en;
