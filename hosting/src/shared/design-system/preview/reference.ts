// Names are public exports; each group preview handles its name in a switch.
export const reference = {
  buttons: {
    Button: 'variant: primary | secondary | danger | ghost | subtle; disabled; size; onClick',
    ButtonLink: 'to; variant; size; block',
  },
  forms: {
    CycleChips:
      'label; items: id, label, ariaLabel, active, step, steps, onCycle (each click advances off → A → B → off)',
    CheckboxField: 'label; checked; onChange; description',
    DimensionsInput: 'fields: [width, height, depth]',
    FileButton: 'accept; multiple; onSelect; disabled',
    FilterChips: 'label; items: id, label, pressed, onToggle',
    Form: 'onSubmit; children',
    IconToggle: 'checked; onChange; checkedLabel; uncheckedLabel',
    MeasureInput: 'value; unit; label; onChange',
    QuantityStepper: 'value; onIncrease; onDecrease; decreaseDisabled',
    RangeField: 'min; max; step; valueText; description; scale; reset; onChange',
    SelectField: 'value; options; onChange; short',
    SwitchField: 'checked; onChange; disabled',
    TextField: 'label; value; onChange; placeholder; error',
  },
  feedback: {
    Badge: 'tone: primary | neutral; children',
    BadgeLink: 'to; tone; children',
    Banner: 'tone: info | warning | error; action; children',
    ElapsedTime: 'since',
    EmptyState: 'title; description; action',
    FailureDetails:
      'summary; hints; detailsTitle; items: id, title, reason, to; onRetry (required); onClear (required); retryLabel; clearLabel; link',
    Loading: 'label',
    ProgressBar: 'value; max; valueText; label',
    ProgressRings:
      'items: id, icon, label, count, value, max, popover: layout, rows, loading, settingsTo',
  },
  typography: {
    Icon: 'name: Lucide identifier; size',
    Code: 'children',
    CodeTitle: 'code; name; marks',
    FragileGlassIcon: 'size; crackColor',
    StatusMark: 'tone: success | pending | empty | car | internal; label',
    StatusNote: 'tone; label; text',
    Text: 'variant: muted | small | strong; children',
    Title: 'level: 1 | 2 | 3; children',
  },
  containers: {
    AppFrame: 'header; navigation; children',
    Card: 'children',
    Collapsible: 'title; summary; defaultOpen; children',
    PanelGrid: 'children',
    SceneLayout: 'controls; scene; panel',
    Screen: 'title; subtitle; embedded; actions',
    Section: 'title; actions; children',
    SplitLayout: 'variant: master-detail | settings; showDetail; leading',
    Stack: 'gap: 1 | 2 | 3 | 4; children',
    StatStrip: 'items; label',
    Row: 'gap; justify: start | between | end; wrap',
  },
  lists: {
    DataTable: 'label; headerLabel; columns; rows; footer; estimatedLabel',
    List: 'label; children',
    ListItem: 'title; subtitle; to; current; onSelect; chevron',
  },
  navigation: {
    AppNavigation: 'items; label',
    PhaseTiles: 'items; unavailableLabel',
    TabBar: 'items; orientation: vertical-desktop; label',
    TopBar: 'brand; homeTo; trailing',
  },
  overlays: {
    Sheet: 'open; onClose; title; closeLabel',
  },
  docs: {
    AttributeTable: 'rows; labels; compact; caption',
    CodeBlock: 'code; language: ts | json; copy; copied; copyFailed',
    DocChipGroups: 'groups',
    DocIndex: 'entries; label; onNavigate; compactId',
    DocNotes: 'entries',
    DocSection: 'id; title; number; intro; backLink',
    DocumentationGuide: 'title; subtitle; eyebrow; index',
    ReferenceEntry: 'name; title; description; icon; badge; note',
    ReferenceGroup: 'id; title; intro; icon; count; expanded; onToggle',
    ReferenceLayout: 'index; children',
  },
  media: {
    Avatar: 'name; photoURL; size: small | large',
    AvatarButton: 'name; label; onClick',
    FileButton: 'onFiles; accept; multiple; disabled',
    MediaField: 'label; value; source; pendingLabel; emptyLabel',
    MediaOrigin: 'source',
    PersonList: 'people; label',
    PhotoCardList: 'photos; label',
    PhotoView: 'url; alt',
    Thumbnail: 'alt; color',
  },
  audio: {
    AudioClip: 'src; meta; transcript; pendingLabel; status',
    AudioList: 'label; children',
    AudioPlayer: 'src; label',
    HoldToRecordButton: 'recording; elapsed; level; onStart; onStop; disabled',
  },
  camera: {
    CameraQrScanner: 'label; cameraLabel; onDetected; onError; storageKey',
  },
  chat: {
    ChatBubble: 'role: user | assistant; tone: normal | error; source',
    ChatComposer: 'value; onChange; onSubmit; disabled; inputDisabled; secondaryAction; stop',
    ChatComposerToolbar: 'notice; children: grouped controls',
    ChatUsageRing: 'label; value; max; total; details; warning; nearLabel; note',
    ChatErrorActions: 'items: { label, url }[]',
    ChatLayout: 'children; composer',
    ChatMessageList: 'label; scrollKey; children',
    ChatAutoRead: 'label; enabled; onToggle',
    ChatMicrophone: 'hold (pointer or keyboard); onStart; onRelease; onCancel',
    ChatReadAloud: 'readLabel; stopLabel; playing; onToggle',
    ChatVoiceFeedback: 'status; partial; active',
    ChatOptions: 'label; title; closeLabel; children',
    ChatVoiceOptions: 'preferred voice; options; value; onChange',
    ChatReferences: 'label; count; children: ordered groups of selected references',
    ChatMediaList: 'layout: photo | audio; children: selected media cards',
    ChatMarkdown: 'text: assistant Markdown without raw HTML',
    ChatPhotoGallery: 'photos; labels: gallery and photo details',
    ChatMediaCard: 'kind: photo | audio; src; caption; origin; sourcePath; featured',
    ChatEntityCards: 'label; items: { to, label, typeLabel, icon }[]',
    QuickReplies: 'items; label; onSelect',
    ChatClosedNotice:
      'children: short closed-conversation text; action: next step (new conversation)',
    ToolActivityGroup: 'title; summary; children: completed tool rows',
    ToolActivityRow:
      'status: running | awaiting | done | error | rejected; args; result; summary; actions',
    TypingIndicator: 'label',
  },
  print: {
    FragileLabelCard: 'title; titleSizeMm; note; preview',
    LabelCard: 'code; category; lines; qr; fragile; preview',
    LabelGallery: 'children',
    PrintSheet: 'children',
    QrBox: 'matrix; title',
    QrCode: 'matrix; title',
  },
  plan2d: {
    Plan2D: 'rooms; items; selectedId; onSelect; onMove; onRotate',
  },
  scene3d: {
    Scene3D: 'boxes; rooms; height; loadingLabel; unavailableLabel',
  },
  viewer3d: {
    Viewer3D:
      'boxes; quality: fast | realistic | raytracing | raytracingFull; interiorLights; visibility; controls; unavailableLabel',
  },
} as const;
export type Group = keyof typeof reference;
export type ComponentName<G extends Group> = keyof (typeof reference)[G];
export type Entry = {
  [G in Group]: { group: G; name: ComponentName<G>; props: string; id: string };
}[Group];
export const entries = (Object.keys(reference) as Group[]).flatMap((group) =>
  Object.entries(reference[group]).map(
    ([name, props]) => ({ group, name, props, id: `${group}-${name}` }) as Entry,
  ),
);
export function searchEntries(query: string) {
  const words = query.toLowerCase().trim().split(/\s+/);
  return entries.filter(({ group, name, props }) =>
    words.every((word) => `@design/${group} ${name} ${props}`.toLowerCase().includes(word)),
  );
}
