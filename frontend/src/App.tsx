import { FormEvent, useEffect, useMemo, useState, type MouseEvent } from 'react'

type TabId = 'nmt' | 'pos' | 'ner'
type ModelKey = 'nmt' | 'pos' | 'ner'

type ApiStatus = 'loading' | 'ready' | 'error'

type ModelStatus = {
  state: 'pending' | 'loading' | 'ready' | 'error'
  error: string | null
}

type StatusResponse = {
  status: ApiStatus
  error: string | null
  models: Record<ModelKey, ModelStatus>
}

type PosResponse = {
  text: string
  tokens: string[]
  label: string[]
}

type NerResponse = {
  segmented: string
  entities: Record<string, string[]>
}

type ResultMap = {
  nmt: string | null
  pos: PosResponse | null
  ner: { segmented: string; entities: Record<string, string[]> } | null
}

type Segment = {
  value: string
  label?: string
}

type TooltipState = {
  title: string
  description: string
  accentClass: string
  x: number
  y: number
}

type MainPanelId = 'input' | 'statistics'

type ModelSummaryRow = {
  name: string
  description: string
  score: string
  latency: string
  notes: string
}

type GalleryItem = {
  src: string
  title: string
  description: string
}

const tabOrder: TabId[] = ['nmt', 'pos', 'ner']

const mainPanels: Array<{ id: MainPanelId; title: string; subtitle: string }> = [
  {
    id: 'input',
    title: 'Input',
    subtitle: 'Nhập văn bản và xem kết quả mô hình.',
  },
  {
    id: 'statistics',
    title: 'Statistic',
    subtitle: 'Tổng quan mô hình và ảnh minh hoạ.',
  },
]

const modelSummaryRows: ModelSummaryRow[] = [
  {
    name: 'NER - production',
    description: 'Mô hình nhận diện thực thể y tế đang phục vụ API chính.',
    score: 'F1 0.947',
    latency: '38 ms',
    notes: 'Dummy data, thay bằng số thật sau.',
  },
  {
    name: 'POS - baseline',
    description: 'Mô hình gắn nhãn từ loại cho luồng đánh giá nội bộ.',
    score: 'Accuracy 0.964',
    latency: '22 ms',
    notes: 'Dummy data, thay bằng số thật sau.',
  },
  {
    name: 'NMT - bilingual',
    description: 'Mô hình dịch Anh - Việt dùng cho bản nháp nhanh.',
    score: 'BLEU 32.8',
    latency: '54 ms',
    notes: 'Dummy data, thay bằng số thật sau.',
  },
]

const galleryItems: GalleryItem[] = [
  {
    src: '/assets/ner/performance.png',
    title: 'NER performance',
    description: 'Model performance sorted by F1 score',
  },
  {
    src: '/assets/nmt/training_curves.png',
    title: 'NMT training curves',
    description: 'Training curves, showing loss and accuracy over epochs',
  },
  {
    src: '/assets/nmt/bleu_scores.png',
    title: 'NMT BLEU scores',
    description: 'BLEU scores on 100 sentences over epochs',
  },
  {
    src: '/assets/nmt/token_length_distribution.png',
    title: 'Token length distribution',
    description: 'Token length distribution in the training dataset',
  },
  {
    src: '/assets/pos/training-curves.png',
    title: 'POS training curves',
    description: 'Training curves for the POS model.',
  },
]

// Optional external links per model. Edit later to add real URLs.
const modelLinks: Partial<Record<ModelKey, { tensorboard?: string }>> = {
  nmt: { tensorboard: 'https://github.com' },
}

// App-level external links (fill in your GitHub repo URL later)
const appLinks: { github: string } = {
  github: 'https://github.com/phnguyen26/nlp-playground',
}

const tabs: Array<{
  id: TabId
  model: ModelKey
  title: string
  subtitle: string
  placeholder: string
}> = [
  {
    id: 'nmt',
    model: 'nmt',
    title: 'En-Vi translation',
    subtitle: 'Dịch Anh - Việt bằng mô hình seq2seq ONNX.',
    placeholder: 'Type English text to translate into Vietnamese...',
  },
  {
    id: 'pos',
    model: 'pos',
    title: 'Pos-Tagging',
    subtitle: 'Phân tích từ loại theo từng token ngay sau khi bạn dừng gõ.',
    placeholder: 'Type English text to analyze part-of-speech tags...',
  },
  {
    id: 'ner',
    model: 'ner',
    title: 'Medical Ner',
    subtitle: 'Named Entity Recognition with PhoBert',
    placeholder: 'Type medical text to recognize named entities...',
  },
]

const examples: Record<TabId, string[]> = {
  nmt: [
    'It works on my machine.',
    'Please take this medicine twice a day after meals.',
    'We will deploy to production on Friday afternoon',
  ],
  pos: [
    'I always push broken code to master',
    'Stackoverflow is  my best friend '
  ],
  ner: [
    'Bác sĩ chỉ định uống một viên Paracetamol để giảm đau đầu sau khi fix bug suốt đêm.',
    'Bệnh nhân có dấu hiệu đau mỏi vai gáy do ngồi gõ code liên tục 12 tiếng.',
    "Bệnh nhân Nguyễn Văn A sốt cao và đau đầu do viêm họng, bác sĩ cho uống Panadol."
  ],
}

const initialInputs: Record<TabId, string> = {
  nmt: examples.nmt[0],
  pos: examples.pos[0],
  ner: examples.ner[0],
}

const nerLabelMeta: Record<string, { label: string; description: string; className: string }> = {
  DISEASESYMTOM: {
    label: 'Bệnh lý / DISEASESYMTOM',
    description: 'Dấu hiệu, triệu chứng hoặc tình trạng bệnh lý được nhắc tới trong câu.',
    className: 'border-rose-200/90 bg-rose-400/35 text-white shadow-[0_0_0_1px_rgba(251,113,133,0.14)]',
  },
  DRUGCHEMICAL: {
    label: 'Thuốc / DRUGCHEMICAL',
    description: 'Tên thuốc, hoạt chất, hoặc thành phần hoá học liên quan đến điều trị.',
    className: 'border-sky-200/90 bg-sky-400/35 text-white shadow-[0_0_0_1px_rgba(96,165,250,0.14)]',
  },
  TREATMENT: {
    label: 'Điều trị / TREATMENT',
    description: 'Phác đồ, thủ thuật hoặc chỉ định điều trị được áp dụng cho người bệnh.',
    className: 'border-cyan-200/90 bg-cyan-400/35 text-white shadow-[0_0_0_1px_rgba(34,211,238,0.14)]',
  },
  DIAGNOSTICS: {
    label: 'Chẩn đoán / DIAGNOSTICS',
    description: 'Kết quả chẩn đoán, kỹ thuật xét nghiệm hoặc phương tiện dùng để kiểm tra.',
    className: 'border-amber-200/90 bg-amber-400/35 text-white shadow-[0_0_0_1px_rgba(251,191,36,0.14)]',
  },
  DATETIME: {
    label: 'Thời gian / DATETIME',
    description: 'Mốc thời gian, ngày tháng, giờ giấc hoặc khoảng thời gian.',
    className: 'border-violet-200/90 bg-violet-400/35 text-white shadow-[0_0_0_1px_rgba(167,139,250,0.14)]',
  },
  AGE: {
    label: 'Tuổi tác / AGE',
    description: 'Số tuổi hoặc cụm từ mô tả độ tuổi của người bệnh.',
    className: 'border-lime-200/90 bg-lime-400/35 text-white shadow-[0_0_0_1px_rgba(163,230,53,0.14)]',
  },
  GENDER: {
    label: 'Giới tính / GENDER',
    description: 'Giới tính hoặc cách diễn đạt liên quan đến giới tính của người bệnh.',
    className: 'border-fuchsia-200/90 bg-fuchsia-400/35 text-white shadow-[0_0_0_1px_rgba(232,121,249,0.14)]',
  },
  UNITCALIBRATOR: {
    label: 'Đơn vị đo / UNITCALIBRATOR',
    description: 'Đơn vị gắn với xét nghiệm, chỉ số hoặc liều lượng.',
    className: 'border-emerald-200/90 bg-emerald-400/30 text-white shadow-[0_0_0_1px_rgba(52,211,153,0.14)]',
  },
  ORGAN: {
    label: 'Cơ quan / ORGAN',
    description: 'Bộ phận cơ thể hoặc cơ quan được nhắc tới trong văn bản y khoa.',
    className: 'border-indigo-200/90 bg-indigo-400/32 text-white shadow-[0_0_0_1px_rgba(129,140,248,0.14)]',
  },
  OCCUPATION: {
    label: 'Nghề nghiệp / OCCUPATION',
    description: 'Nghề hoặc vai trò công việc của cá nhân.',
    className: 'border-teal-200/90 bg-teal-400/30 text-white shadow-[0_0_0_1px_rgba(45,212,191,0.14)]',
  },
  LOCATION: {
    label: 'Địa điểm / LOCATION',
    description: 'Nơi chốn, cơ sở y tế hoặc vị trí địa lý được đề cập.',
    className: 'border-blue-200/90 bg-blue-400/30 text-white shadow-[0_0_0_1px_rgba(96,165,250,0.14)]',
  },
  MEDDEVICETECHNIQUE: {
    label: 'Thiết bị / MEDDEVICETECHNIQUE',
    description: 'Thiết bị, phương tiện hoặc kỹ thuật y học được dùng trong chăm sóc.',
    className: 'border-cyan-200/90 bg-cyan-300/30 text-white shadow-[0_0_0_1px_rgba(34,211,238,0.14)]',
  },
  PERSONALCARE: {
    label: 'Chăm sóc cá nhân / PERSONALCARE',
    description: 'Hoạt động chăm sóc, vệ sinh hoặc theo dõi sức khoẻ cá nhân.',
    className: 'border-rose-200/90 bg-rose-300/30 text-white shadow-[0_0_0_1px_rgba(244,114,182,0.14)]',
  },
  PREVENTIVEMED: {
    label: 'Dự phòng / PREVENTIVEMED',
    description: 'Biện pháp phòng ngừa, thuốc dự phòng hoặc can thiệp dự phòng.',
    className: 'border-emerald-200/90 bg-emerald-300/30 text-white shadow-[0_0_0_1px_rgba(74,222,128,0.14)]',
  },
  FOODDRINK: {
    label: 'Thực phẩm / FOODDRINK',
    description: 'Món ăn, đồ uống hoặc thành phần dinh dưỡng có liên quan.',
    className: 'border-orange-200/90 bg-orange-400/30 text-white shadow-[0_0_0_1px_rgba(251,146,60,0.14)]',
  },
  SURGERY: {
    label: 'Phẫu thuật / SURGERY',
    description: 'Thủ thuật hoặc can thiệp phẫu thuật được nhắc tới trong câu.',
    className: 'border-pink-200/90 bg-pink-400/30 text-white shadow-[0_0_0_1px_rgba(244,114,182,0.14)]',
  },
  ORGANIZATION: {
    label: 'Tổ chức / ORGANIZATION',
    description: 'Tên cơ quan, bệnh viện, đơn vị hay tổ chức y tế.',
    className: 'border-slate-200/90 bg-slate-400/30 text-white shadow-[0_0_0_1px_rgba(148,163,184,0.14)]',
  },
  TRANSPORTATION: {
    label: 'Phương tiện di chuyển / TRANSPORTATION',
    description: 'Phương tiện vận chuyển, di chuyển hoặc đưa đón người bệnh.',
    className: 'border-yellow-200/90 bg-yellow-400/30 text-slate-950 shadow-[0_0_0_1px_rgba(250,204,21,0.14)]',
  },
}

const posLabelMeta: Record<string, { label: string; description: string; className: string }> = {
  POS: {
    label: 'Possessive ending',
    description: 'Hậu tố sở hữu, thường là “\'s” hoặc “s\'”.',
    className: 'border-fuchsia-200/90 bg-fuchsia-400/30 text-white shadow-[0_0_0_1px_rgba(232,121,249,0.14)]',
  },
  '$': {
    label: 'Dollar sign',
    description: 'Ký hiệu tiền tệ “$”.',
    className: 'border-emerald-200/90 bg-emerald-400/30 text-white shadow-[0_0_0_1px_rgba(52,211,153,0.14)]',
  },
  UH: {
    label: 'Interjection',
    description: 'Thán từ như “oh”, “wow”, “uh”.',
    className: 'border-amber-200/90 bg-amber-400/30 text-white shadow-[0_0_0_1px_rgba(251,191,36,0.14)]',
  },
  "''": {
    label: 'Closing quote',
    description: 'Dấu ngoặc kép đóng.',
    className: 'border-cyan-200/90 bg-cyan-400/30 text-white shadow-[0_0_0_1px_rgba(34,211,238,0.14)]',
  },
  CD: {
    label: 'Cardinal number',
    description: 'Số đếm hoặc số lượng.',
    className: 'border-sky-200/90 bg-sky-400/30 text-white shadow-[0_0_0_1px_rgba(96,165,250,0.14)]',
  },
  NNPS: {
    label: 'Proper noun, plural',
    description: 'Danh từ riêng số nhiều.',
    className: 'border-indigo-200/90 bg-indigo-400/30 text-white shadow-[0_0_0_1px_rgba(129,140,248,0.14)]',
  },
  VBZ: {
    label: 'Verb, 3rd singular present',
    description: 'Động từ ngôi thứ ba số ít thì hiện tại.',
    className: 'border-rose-200/90 bg-rose-400/30 text-white shadow-[0_0_0_1px_rgba(251,113,133,0.14)]',
  },
  '#': {
    label: 'Pound sign',
    description: 'Ký hiệu số hoặc dấu “#”.',
    className: 'border-violet-200/90 bg-violet-400/30 text-white shadow-[0_0_0_1px_rgba(167,139,250,0.14)]',
  },
  '.': {
    label: 'Sentence punctuation',
    description: 'Dấu chấm hoặc dấu câu kết thúc câu.',
    className: 'border-slate-200/90 bg-slate-400/30 text-white shadow-[0_0_0_1px_rgba(148,163,184,0.14)]',
  },
  'PRP$': {
    label: 'Possessive pronoun',
    description: 'Đại từ sở hữu như “my”, “your”, “his”, “her”.',
    className: 'border-fuchsia-200/90 bg-fuchsia-400/30 text-white shadow-[0_0_0_1px_rgba(232,121,249,0.14)]',
  },
  ',': {
    label: 'Comma',
    description: 'Dấu phẩy.',
    className: 'border-emerald-200/90 bg-emerald-400/28 text-white shadow-[0_0_0_1px_rgba(52,211,153,0.12)]',
  },
  WDT: {
    label: 'Wh-determiner',
    description: 'Từ định lượng/hỏi như “which”, “that”, “what”.',
    className: 'border-blue-200/90 bg-blue-400/30 text-white shadow-[0_0_0_1px_rgba(96,165,250,0.14)]',
  },
  ':': {
    label: 'Colon',
    description: 'Dấu hai chấm, chấm phẩy hoặc dấu phân tách.',
    className: 'border-orange-200/90 bg-orange-400/30 text-white shadow-[0_0_0_1px_rgba(251,146,60,0.14)]',
  },
  MD: {
    label: 'Modal',
    description: 'Trợ động từ tình thái như “can”, “should”, “may”.',
    className: 'border-cyan-200/90 bg-cyan-400/30 text-white shadow-[0_0_0_1px_rgba(34,211,238,0.14)]',
  },
  VB: {
    label: 'Base verb',
    description: 'Động từ nguyên mẫu.',
    className: 'border-sky-200/90 bg-sky-400/30 text-white shadow-[0_0_0_1px_rgba(96,165,250,0.14)]',
  },
  CC: {
    label: 'Coordinating conjunction',
    description: 'Liên từ phối hợp như “and”, “or”, “but”.',
    className: 'border-amber-200/90 bg-amber-400/30 text-white shadow-[0_0_0_1px_rgba(251,191,36,0.14)]',
  },
  EX: {
    label: 'Existential there',
    description: 'Từ “there” mang nghĩa tồn tại/hiện hữu.',
    className: 'border-violet-200/90 bg-violet-400/30 text-white shadow-[0_0_0_1px_rgba(167,139,250,0.14)]',
  },
  SYM: {
    label: 'Symbol',
    description: 'Ký hiệu đặc biệt.',
    className: 'border-pink-200/90 bg-pink-400/30 text-white shadow-[0_0_0_1px_rgba(244,114,182,0.14)]',
  },
  NNS: {
    label: 'Plural noun',
    description: 'Danh từ số nhiều.',
    className: 'border-emerald-200/90 bg-emerald-400/30 text-white shadow-[0_0_0_1px_rgba(52,211,153,0.14)]',
  },
  JJR: {
    label: 'Comparative adjective',
    description: 'Tính từ so sánh hơn.',
    className: 'border-rose-200/90 bg-rose-400/30 text-white shadow-[0_0_0_1px_rgba(251,113,133,0.14)]',
  },
  VBN: {
    label: 'Past participle',
    description: 'Phân từ quá khứ.',
    className: 'border-sky-200/90 bg-sky-400/30 text-white shadow-[0_0_0_1px_rgba(96,165,250,0.14)]',
  },
  RBS: {
    label: 'Superlative adverb',
    description: 'Trạng từ so sánh nhất.',
    className: 'border-cyan-200/90 bg-cyan-400/30 text-white shadow-[0_0_0_1px_rgba(34,211,238,0.14)]',
  },
  'WP$': {
    label: 'Possessive wh-pronoun',
    description: 'Đại từ hỏi sở hữu.',
    className: 'border-violet-200/90 bg-violet-400/30 text-white shadow-[0_0_0_1px_rgba(167,139,250,0.14)]',
  },
  VBP: {
    label: 'Verb, non-3rd singular present',
    description: 'Động từ hiện tại không ở ngôi thứ ba số ít.',
    className: 'border-fuchsia-200/90 bg-fuchsia-400/30 text-white shadow-[0_0_0_1px_rgba(232,121,249,0.14)]',
  },
  NNP: {
    label: 'Proper noun, singular',
    description: 'Danh từ riêng số ít.',
    className: 'border-blue-200/90 bg-blue-400/30 text-white shadow-[0_0_0_1px_rgba(96,165,250,0.14)]',
  },
  '-NONE-': {
    label: 'Empty category',
    description: 'Nhãn rỗng / thành phần không được gán từ.',
    className: 'border-slate-200/90 bg-slate-400/30 text-white shadow-[0_0_0_1px_rgba(148,163,184,0.14)]',
  },
  JJS: {
    label: 'Superlative adjective',
    description: 'Tính từ so sánh nhất.',
    className: 'border-orange-200/90 bg-orange-400/30 text-white shadow-[0_0_0_1px_rgba(251,146,60,0.14)]',
  },
  RB: {
    label: 'Adverb',
    description: 'Trạng từ.',
    className: 'border-emerald-200/90 bg-emerald-400/30 text-white shadow-[0_0_0_1px_rgba(52,211,153,0.14)]',
  },
  '-RRB-': {
    label: 'Right round bracket',
    description: 'Dấu ngoặc tròn đóng.',
    className: 'border-slate-200/90 bg-slate-400/30 text-white shadow-[0_0_0_1px_rgba(148,163,184,0.14)]',
  },
  WP: {
    label: 'Wh-pronoun',
    description: 'Đại từ hỏi như “who”, “what”, “which”.',
    className: 'border-indigo-200/90 bg-indigo-400/30 text-white shadow-[0_0_0_1px_rgba(129,140,248,0.14)]',
  },
  RP: {
    label: 'Particle',
    description: 'Tiểu từ đi kèm động từ hoặc cụm động từ.',
    className: 'border-pink-200/90 bg-pink-400/30 text-white shadow-[0_0_0_1px_rgba(244,114,182,0.14)]',
  },
  RBR: {
    label: 'Comparative adverb',
    description: 'Trạng từ so sánh hơn.',
    className: 'border-cyan-200/90 bg-cyan-400/30 text-white shadow-[0_0_0_1px_rgba(34,211,238,0.14)]',
  },
  '-LRB-': {
    label: 'Left round bracket',
    description: 'Dấu ngoặc tròn mở.',
    className: 'border-slate-200/90 bg-slate-400/30 text-white shadow-[0_0_0_1px_rgba(148,163,184,0.14)]',
  },
  PRP: {
    label: 'Personal pronoun',
    description: 'Đại từ nhân xưng.',
    className: 'border-rose-200/90 bg-rose-400/30 text-white shadow-[0_0_0_1px_rgba(251,113,133,0.14)]',
  },
  LS: {
    label: 'List item marker',
    description: 'Ký hiệu mục danh sách.',
    className: 'border-orange-200/90 bg-orange-400/30 text-white shadow-[0_0_0_1px_rgba(251,146,60,0.14)]',
  },
  VBG: {
    label: 'Gerund / participle',
    description: 'Danh động từ hoặc phân từ hiện tại.',
    className: 'border-teal-200/90 bg-teal-400/30 text-white shadow-[0_0_0_1px_rgba(45,212,191,0.14)]',
  },
  '``': {
    label: 'Opening quote',
    description: 'Dấu ngoặc kép mở.',
    className: 'border-cyan-200/90 bg-cyan-400/30 text-white shadow-[0_0_0_1px_rgba(34,211,238,0.14)]',
  },
  DT: {
    label: 'Determiner',
    description: 'Từ hạn định như “the”, “a”, “this”.',
    className: 'border-amber-200/90 bg-amber-400/30 text-white shadow-[0_0_0_1px_rgba(251,191,36,0.14)]',
  },
  NN: {
    label: 'Noun',
    description: 'Danh từ.',
    className: 'border-sky-200/90 bg-sky-400/30 text-white shadow-[0_0_0_1px_rgba(96,165,250,0.14)]',
  },
  VBD: {
    label: 'Verb, past tense',
    description: 'Động từ ở thì quá khứ.',
    className: 'border-fuchsia-200/90 bg-fuchsia-400/30 text-white shadow-[0_0_0_1px_rgba(232,121,249,0.14)]',
  },
  FW: {
    label: 'Foreign word',
    description: 'Từ ngoại lai hoặc không thuộc từ vựng chuẩn.',
    className: 'border-violet-200/90 bg-violet-400/30 text-white shadow-[0_0_0_1px_rgba(167,139,250,0.14)]',
  },
  WRB: {
    label: 'Wh-adverb',
    description: 'Trạng từ hỏi như “where”, “when”, “why”.',
    className: 'border-lime-200/90 bg-lime-400/30 text-white shadow-[0_0_0_1px_rgba(163,230,53,0.14)]',
  },
  JJ: {
    label: 'Adjective',
    description: 'Tính từ.',
    className: 'border-rose-200/90 bg-rose-400/30 text-white shadow-[0_0_0_1px_rgba(251,113,133,0.14)]',
  },
  TO: {
    label: 'To',
    description: 'Từ “to” trong cụm động từ nguyên mẫu.',
    className: 'border-blue-200/90 bg-blue-400/30 text-white shadow-[0_0_0_1px_rgba(96,165,250,0.14)]',
  },
  PDT: {
    label: 'Predeterminer',
    description: 'Từ định lượng đứng trước determiner.',
    className: 'border-orange-200/90 bg-orange-400/30 text-white shadow-[0_0_0_1px_rgba(251,146,60,0.14)]',
  },
  IN: {
    label: 'Preposition / subordinating conjunction',
    description: 'Giới từ hoặc liên từ phụ thuộc.',
    className: 'border-emerald-200/90 bg-emerald-400/30 text-white shadow-[0_0_0_1px_rgba(52,211,153,0.14)]',
  },
}

const posPalette = [
  'border-cyan-200/90 bg-cyan-400/30 text-white shadow-[0_0_0_1px_rgba(34,211,238,0.14)]',
  'border-sky-200/90 bg-sky-400/30 text-white shadow-[0_0_0_1px_rgba(96,165,250,0.14)]',
  'border-fuchsia-200/90 bg-fuchsia-400/30 text-white shadow-[0_0_0_1px_rgba(232,121,249,0.14)]',
  'border-emerald-200/90 bg-emerald-400/30 text-white shadow-[0_0_0_1px_rgba(52,211,153,0.14)]',
  'border-amber-200/90 bg-amber-400/30 text-white shadow-[0_0_0_1px_rgba(251,191,36,0.14)]',
  'border-violet-200/90 bg-violet-400/30 text-white shadow-[0_0_0_1px_rgba(167,139,250,0.14)]',
]

const nerPalette = [
  'border-rose-200/90 bg-rose-400/35 text-white shadow-[0_0_0_1px_rgba(251,113,133,0.14)]',
  'border-sky-200/90 bg-sky-400/35 text-white shadow-[0_0_0_1px_rgba(96,165,250,0.14)]',
  'border-cyan-200/90 bg-cyan-400/35 text-white shadow-[0_0_0_1px_rgba(34,211,238,0.14)]',
  'border-amber-200/90 bg-amber-400/35 text-white shadow-[0_0_0_1px_rgba(251,191,36,0.14)]',
  'border-violet-200/90 bg-violet-400/35 text-white shadow-[0_0_0_1px_rgba(167,139,250,0.14)]',
  'border-lime-200/90 bg-lime-400/30 text-white shadow-[0_0_0_1px_rgba(163,230,53,0.14)]',
  'border-emerald-200/90 bg-emerald-400/30 text-white shadow-[0_0_0_1px_rgba(52,211,153,0.14)]',
  'border-fuchsia-200/90 bg-fuchsia-400/30 text-white shadow-[0_0_0_1px_rgba(232,121,249,0.14)]',
]

function hashLabel(label: string) {
  return [...label].reduce((sum, char) => sum + char.charCodeAt(0), 0)
}

function getPosMeta(label: string) {
  return (
    posLabelMeta[label] ?? {
      label,
      description: 'Nhãn POS do token đang được mô hình dự đoán.',
      className: posPalette[hashLabel(label) % posPalette.length],
    }
  )
}

function getNerMeta(label: string) {
  const baseLabel = label.replace(/^[BI]-/, '')

  if (baseLabel === '0') {
    return {
      label: '0',
      description:
        'Nhãn nền cho token không thuộc thực thể. Hệ thống giữ nguyên văn bản và không tô màu cho tag này.',
      className: 'border-white/10 bg-transparent text-slate-300',
    }
  }

  return (
    nerLabelMeta[baseLabel] ?? {
      label: baseLabel,
      description: 'Thực thể được mô hình NER nhận diện từ văn bản.',
      className: nerPalette[hashLabel(baseLabel) % nerPalette.length],
    }
  )
}

function statusTone(status?: string) {
  if (status === 'ready') {
    return 'bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.8)]'
  }

  if (status === 'error') {
    return 'bg-rose-400 shadow-[0_0_16px_rgba(251,113,133,0.8)]'
  }

  return 'bg-amber-300 shadow-[0_0_16px_rgba(252,211,77,0.8)]'
}

function parseApiError(payload: unknown, fallback: string) {
  if (typeof payload === 'string' && payload.trim().length > 0) {
    return payload
  }

  if (payload && typeof payload === 'object') {
    if ('detail' in payload) {
      return parseApiError((payload as { detail: unknown }).detail, fallback)
    }

    if ('error' in payload && typeof (payload as { error?: unknown }).error === 'string') {
      return (payload as { error: string }).error
    }
  }

  return fallback
}

function chunkText(text: string, entities: Record<string, string[]>) {
  const phrases = Object.entries(entities)
    .flatMap(([label, values]) => values.map((value) => ({ label, value })))
    .filter(({ label }) => label !== '0')
    .filter(({ value }) => value.trim().length > 0)
    .sort((left, right) => right.value.length - left.value.length)

  if (phrases.length === 0) {
    return [{ value: text } satisfies Segment]
  }

  const normalized = text.toLowerCase()
  const segments: Segment[] = []
  let cursor = 0

  while (cursor < text.length) {
    let matched = false

    for (const phrase of phrases) {
      const raw = phrase.value.trim()
      const lowerValue = raw.toLowerCase()

      if (!normalized.startsWith(lowerValue, cursor)) {
        continue
      }

      if (cursor > 0) {
        const previousChar = normalized[cursor - 1]
        if (/\p{L}|\p{N}/u.test(previousChar)) {
          continue
        }
      }

      const nextIndex = cursor + raw.length
      if (nextIndex < text.length) {
        const nextChar = normalized[nextIndex]
        if (/\p{L}|\p{N}/u.test(nextChar)) {
          continue
        }
      }

      matched = true
      segments.push({ value: text.slice(cursor, nextIndex), label: phrase.label })
      cursor = nextIndex
      break
    }

    if (matched) {
      continue
    }

    const nextCursor = cursor + 1
    const last = segments[segments.length - 1]
    if (last && !last.label) {
      last.value += text.slice(cursor, nextCursor)
    } else {
      segments.push({ value: text.slice(cursor, nextCursor) })
    }
    cursor = nextCursor
  }

  return segments
}


function iconForTab(tabId: TabId) {
  const commonProps = {
    className: 'h-4 w-4',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }

  if (tabId === 'nmt') {
    return (
      <svg {...commonProps}>
        <path d="m5 8 6 6" />
        <path d="m4 14 6-6 2-3" />
        <path d="M2 5h12" />
        <path d="M7 2h1" />
        <path d="m22 22-5-10-5 10" />
        <path d="M14 18h6" />
      </svg>
    )
  }

  // 2. Part-of-Speech Tagging (POS) - Icon Chiếc nhãn (Tag) phân loại
  if (tabId === 'pos') {
    return (
      <svg {...commonProps}>
        <path d="M12 2H2v10l9.29 9.29c.39.39 1.02.39 1.41 0l7.59-7.59c.39-.39.39-1.02 0-1.41L12 2z" />
        <path d="M6 6h.01" />
      </svg>
    )
  }

  // 3. Medical NER (Mặc định) - Icon Chữ thập Y tế đặt trong vòng tròn tiêu điểm
  return (
    <svg {...commonProps}>
      <path d="M12 8v8" />
      <path d="M8 12h8" />
      <circle cx="12" cy="12" r="10" />
    </svg>
  )
}

function iconForPanel(panelId: MainPanelId) {
  const commonProps = {
    className: 'h-5 w-5 text-current',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
  }

  if (panelId === 'input') {
    return (
      <svg {...commonProps}>
        <path d="M4 5h16" />
        <path d="M4 9h10" />
        <path d="M4 13h8" />
        <path d="M4 17h12" />
      </svg>
    )
  }

  return (
    <svg {...commonProps}>
      <path d="M4 19V5" />
      <path d="M4 19h16" />
      <path d="M8 15V10" />
      <path d="M12 15V7" />
      <path d="M16 15v-4" />
    </svg>
  )
}

function iconGithub() {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2C6.477 2 2 6.477 2 12c0 4.418 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.009-.868-.013-1.703-2.782.605-3.369-1.34-3.369-1.34-.454-1.155-1.11-1.464-1.11-1.464-.908-.62.069-.607.069-.607 1.004.07 1.532 1.032 1.532 1.032.892 1.528 2.341 1.087 2.91.832.091-.647.35-1.087.636-1.337-2.221-.252-4.555-1.112-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.026A9.564 9.564 0 0 1 12 6.844c.85.004 1.705.115 2.504.337 1.909-1.295 2.748-1.026 2.748-1.026.546 1.377.203 2.394.1 2.647.64.7 1.028 1.595 1.028 2.688 0 3.849-2.337 4.695-4.566 4.943.359.309.679.919.679 1.852 0 1.336-.012 2.415-.012 2.743 0 .268.18.579.688.48A10.013 10.013 0 0 0 22 12c0-5.523-4.477-10-10-10Z" />
    </svg>
  )
}

function App() {  
  const [activeTab, setActiveTab] = useState<TabId>('nmt')
  const [activePanel, setActivePanel] = useState<MainPanelId>('input')
  const [inputs, setInputs] = useState(initialInputs)
  const [status, setStatus] = useState<StatusResponse | null>(null)
  const [results, setResults] = useState<ResultMap>({
    nmt: null,
    pos: null,
    ner: null,
  })
  const [pending, setPending] = useState<Record<TabId, boolean>>({
    nmt: false,
    pos: false,
    ner: false,
  })
  const [errors, setErrors] = useState<Record<TabId, string | null>>({
    nmt: null,
    pos: null,
    ner: null,
  })
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)
  const [selectedImage, setSelectedImage] = useState<GalleryItem | null>(null)

  const currentTab = tabs.find((tab) => tab.id === activeTab) ?? tabs[0]
  const currentText = inputs[activeTab]

  useEffect(() => {
    let cancelled = false
    let intervalId: number | undefined

    const loadStatus = async () => {
      try {
        const response = await fetch('/api/status')
        const data = (await response.json()) as StatusResponse
        if (!cancelled) {
          setStatus(data)
        }
      } catch {
        if (!cancelled) {
          setStatus({
            status: 'loading',
            error: null,
            models: {
              nmt: { state: 'pending', error: null },
              pos: { state: 'pending', error: null },
              ner: { state: 'pending', error: null },
            },
          })
        }
      }
    }

    void loadStatus()
    intervalId = window.setInterval(() => {
      void loadStatus()
    }, 2000)

    return () => {
      cancelled = true
      if (intervalId) {
        window.clearInterval(intervalId)
      }
    }
  }, [])

  const runInference = async (tabId: TabId, value: string, signal?: AbortSignal) => {
    const trimmedValue = value.trim()

    if (trimmedValue.length === 0) {
      setResults((current: ResultMap) => ({ ...current, [tabId]: null }))
      setErrors((current: Record<TabId, string | null>) => ({ ...current, [tabId]: null }))
      setPending((current: Record<TabId, boolean>) => ({ ...current, [tabId]: false }))
      return
    }

    const endpoint = tabId === 'nmt' ? 'translate' : tabId
    const url = `/api/${endpoint}?${new URLSearchParams({ text: value }).toString()}`

    setPending((current: Record<TabId, boolean>) => ({ ...current, [tabId]: true }))
    setErrors((current: Record<TabId, string | null>) => ({ ...current, [tabId]: null }))

    try {
      const response = await fetch(url, {
        method: 'POST',
        signal,
      })

      const payload = (await response.json()) as unknown

      if (!response.ok) {
        throw new Error(parseApiError(payload, 'Khong the xu ly yeu cau.'))
      }

      if (tabId === 'nmt') {
        const translation = (payload as { translation: string }).translation
        setResults((current: ResultMap) => ({ ...current, nmt: translation }))
      }

      if (tabId === 'pos') {
        setResults((current: ResultMap) => ({ ...current, pos: payload as PosResponse }))
      }

      if (tabId === 'ner') {
        setResults((current: ResultMap) => ({ ...current, ner: payload as NerResponse }))
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return
      }

      setErrors((current: Record<TabId, string | null>) => ({
        ...current,
        [tabId]: error instanceof Error ? error.message : 'Khong the xu ly yeu cau.',
      }))
    } finally {
      if (!signal?.aborted) {
        setPending((current: Record<TabId, boolean>) => ({ ...current, [tabId]: false }))
      }
    }
  }

  useEffect(() => {
    if (status?.status !== 'ready') {
      return
    }

    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => {
      void runInference(activeTab, currentText, controller.signal)
    }, 450)

    return () => {
      controller.abort()
      window.clearTimeout(timeoutId)
    }
  }, [activeTab, currentText, status?.status])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await runInference(activeTab, currentText)
  }

  const nerSegments = useMemo(() => {
    const seg = results.ner?.segmented ?? inputs.ner
    const ents = results.ner?.entities ?? {}
    return chunkText(seg, ents)
  }, [inputs.ner, results.ner])

  const entitySummary = useMemo(() => {
    return (Object.entries(results.ner?.entities ?? {}) as Array<[string, string[]]>)
      .filter(([label]) => label !== '0')
      .sort(
        (left, right) => right[1].length - left[1].length,
      )
  }, [results.ner])

  const zeroTags = useMemo(() => {
    return (results.ner?.entities?.['0'] ?? []).filter((value) => value.trim().length > 0)
  }, [results.ner])

  const posPairs = useMemo(() => {
    if (!results.pos) {
      return []
    }

    return results.pos.tokens.map((token: string, index: number) => ({
      token,
      label: results.pos?.label[index] ?? 'N',
    }))
  }, [results.pos])

  const showTooltip = (
    event: MouseEvent<HTMLElement>,
    title: string,
    description: string,
    accentClass: string,
  ) => {
    setTooltip({
      title,
      description,
      accentClass,
      x: event.clientX,
      y: event.clientY,
    })
  }

  const statusText = status?.status


  const isBlocking = status?.status !== 'ready'
  const inputPanelActive = activePanel === 'input'

  return (
    <div className="relative min-h-screen overflow-hidden px-4 py-6 sm:px-6 lg:px-8">
      <div className="ambient-orb left-10 top-16 h-72 w-72 rounded-[38%_62%_54%_46%_/_44%_46%_54%_56%] bg-[radial-gradient(circle,rgba(69,140,255,0.26)_0%,rgba(69,140,255,0.05)_65%,transparent_75%)]" />
      <div className="ambient-orb bottom-20 right-10 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(87,229,197,0.2)_0%,rgba(87,229,197,0.05)_64%,transparent_74%)]" />

      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-6xl flex-col gap-5">
        <header className="glass-panel rounded-[28px] px-5 py-5 sm:px-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#5f8cff,#4fd8bc)] font-['Space_Grotesk'] text-lg font-bold text-slate-950 shadow-[0_10px_28px_rgba(69,140,255,0.3)]">
                  N
                </div>
                <div>
                  <h1 className=" text-2xl font-bold tracking-tight text-white sm:text-[2rem]">
                    NLP PLayground
                  </h1>
                  {/* <p className="mt-1 text-sm text-slate-400">
                    Bo cong cu xu ly ngon ngu tu nhien
                  </p> */}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 lg:self-center">
              <div className="flex items-center gap-3 self-start rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300">
                <span className={`status-dot ${statusTone(status?.status)}`} />
                <span>{statusText}</span>
              </div>
              <a
                href={appLinks.github || '#'}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open GitHub repository"
                className={`inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/5 p-2.5 text-slate-200 transition hover:bg-white/10 ${appLinks.github ? '' : 'pointer-events-none opacity-50'}`}
              >
                {iconGithub()}
              </a>
            </div>
          </div>

          <nav className="mt-5 flex flex-wrap gap-3" aria-label="NLP tasks">
            {tabs.map((tab) => {
              const tabActive = tab.id === activeTab
              return (
                <button
                  key={tab.id}
                  type="button"
                  className={`tab-button ${tabActive ? 'tab-button-active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {iconForTab(tab.id)}
                  <span>{tab.title}</span>
                </button>
              )
            })}
          </nav>
        </header>

        <main className="grid gap-3 xl:grid-cols-[max-content_minmax(0,1fr)]">
          <aside className="glass-panel rounded-2xl p-2 xl:sticky xl:top-6 xl:h-fit w-fit">
            <div className="grid gap-2">
              {mainPanels.map((panel) => {
                const active = panel.id === activePanel
                return (
                  <button
                    key={panel.id}
                    type="button"
                    className={`flex h-12 w-12 items-center justify-center rounded-xl border transition ${active ? 'border-sky-300/35 bg-sky-400/12 text-white shadow-[0_14px_30px_rgba(56,189,248,0.16)]' : 'border-white/10 bg-white/4 text-slate-300 hover:-translate-y-0.5 hover:border-sky-300/25 hover:bg-white/7 hover:text-white'}`}
                    onClick={() => setActivePanel(panel.id)}
                  >
                    {panel.id === 'input' ? iconForPanel('input') : iconForPanel('statistics')}
                  </button>
                )
              })}
            </div>
          </aside>

          <section className="glass-panel rounded-[28px] p-5 sm:p-6">
            <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-sky-300">
                  {inputPanelActive ? currentTab.title : 'MODELS SUMMARY'}
                </p>
                <h3 className="font-['Space_Grotesk'] text-2xl font-bold tracking-tight text-white sm:text-4xl">
                  {/* {inputPanelActive ? currentTab.subtitle : ''} */}
                </h3>
              </div>
              
            </div>

            {inputPanelActive ? (
              <>
                <div className="mb-5 flex flex-wrap gap-2">
                  {examples[activeTab].map((example) => (
                    <button
                      key={example}
                      type="button"
                      className="rounded-full border border-white/10 bg-slate-900/80 px-4 py-2 text-sm text-slate-200 transition hover:-translate-y-0.5 hover:border-sky-300/35 hover:bg-slate-800"
                      onClick={() => setInputs((current) => ({ ...current, [activeTab]: example }))}
                    >
                      {example}
                    </button>
                  ))}
                </div>

                <form className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]" onSubmit={handleSubmit}>
                  <label className="rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(15,21,35,0.96),rgba(13,18,30,0.9))] p-5">
                    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                          Input
                        </p>
                      </div>
                      <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200">
                        {currentText.trim().length} characters
                      </span>
                    </div>

                    <textarea
                      className="min-h-[260px] w-full resize-y rounded-[22px] border border-white/10 bg-slate-950/80 px-4 py-4 text-base leading-7 text-slate-100 outline-none transition focus:border-sky-400/70 focus:ring-4 focus:ring-sky-500/12"
                      value={currentText}
                      onChange={(event) =>
                        setInputs((current) => ({
                          ...current,
                          [activeTab]: event.target.value,
                        }))
                      }
                      placeholder={currentTab.placeholder}
                    />

                    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <span className="text-sm text-slate-400">
                        {pending[activeTab]
                          ? 'Inferencing...'
                          : errors[activeTab]
                            ? 'An error occured.'
                            : 'Successful'}
                      </span>

                      <button
                        type="submit"
                        disabled={isBlocking || pending[activeTab] || currentText.trim().length === 0}
                        className="inline-flex items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#4f8cff,#3b82f6)] px-5 py-3 text-sm font-semibold text-white shadow-[0_18px_32px_rgba(59,130,246,0.32)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {pending[activeTab] ? 'Running...' : 'Run'}
                      </button>
                    </div>
                  </label>

                  <article className="rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(15,21,35,0.96),rgba(13,18,30,0.9))] p-5">
                    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                          Output
                        </p>
              
                      </div>
                      <span className="rounded-full border border-sky-400/20 bg-sky-500/10 px-3 py-2 text-sm text-sky-100">
                        {activeTab === 'nmt'
                          // ? `${results.nmt.length} tokens`
                          ? "output"
                          : activeTab === 'pos'
                            ? `${posPairs.length} token`
                            : `${entitySummary.reduce((sum, [, values]) => sum + values.length, 0)} entities`}
                      </span>
                    </div>

                    {errors[activeTab] ? (
                      <div className="mb-4 rounded-2xl border border-rose-300/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
                        {errors[activeTab]}
                      </div>
                    ) : null}

                    {activeTab === 'nmt' ? (
                      <div className="grid gap-4">
                        <div className="rounded-[22px] border border-white/10 bg-slate-950/72 p-5">
                          
                          <p className="min-h-[220px] whitespace-pre-wrap text-lg leading-8 text-slate-100">
                            {results.nmt ?? (<p className="text-sm text-slate-400">Output will appear here.</p>)}
                          </p>
                        </div>
                      </div>
                    ) : null}

                    {activeTab === 'pos' ? (
                      <div className="grid gap-4">
                        <div className="min-h-[300px] rounded-[22px] border border-white/10 bg-slate-950/72 p-4">
                          <div className="flex flex-wrap gap-3">
                            {posPairs.length > 0 ? (
                              posPairs.map(({ token, label }, index) => {
                                const meta = getPosMeta(label)

                                return (
                                  <div
                                    key={`${token}-${index}`}
                                    className="min-w-[68px] rounded-2xl border border-white/8 bg-slate-900/55 px-3 py-3 text-center transition hover:-translate-y-0.5 hover:border-cyan-300/45 hover:bg-slate-800/95"
                                    onMouseEnter={(event) =>
                                      showTooltip(event, meta.label, meta.description, meta.className)
                                    }
                                    onMouseMove={(event) =>
                                      showTooltip(event, meta.label, meta.description, meta.className)
                                    }
                                    onMouseLeave={() => setTooltip(null)}
                                  >
                                    <div className="mb-2 text-base font-semibold text-white">{token}</div>
                                    <div
                                      className={`inline-flex rounded-lg border px-2.5 py-1 text-xs font-bold uppercase tracking-[0.08em] ${meta.className}`}
                                    >
                                      {label}
                                    </div>
                                  </div>
                                )
                              })
                            ) : (
                              <p className="text-sm text-slate-400">Output will appear here.</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : null}

                    {activeTab === 'ner' ? (
                      <div className="grid gap-4">
                        <div className="min-h-[220px] rounded-[22px] border border-white/10 bg-slate-950/72 p-5 text-lg leading-9 text-slate-100">
                          {nerSegments.map((segment, index) => {
                            if (!segment.label) {
                              return <span key={`${segment.value}-${index}`}>{segment.value}</span>
                            }

                            const meta = getNerMeta(segment.label)

                            if (segment.label === '0') {
                              return (
                                <span
                                  key={`${segment.value}-${segment.label}-${index}`}
                                  className="mx-0.5 inline-flex rounded-xl border border-white/10 bg-transparent px-2 py-0.5 leading-7 text-slate-300"
                                  title={meta.description}
                                >
                                  {segment.value}
                                </span>
                              )
                            }

                            return (
                              <span
                                key={`${segment.value}-${segment.label}-${index}`}
                                className={`mx-0.5 inline-flex cursor-help rounded-xl border px-2 py-0.5 leading-7 transition hover:-translate-y-0.5 ${meta.className}`}
                                onMouseEnter={(event) =>
                                  showTooltip(event, meta.label, meta.description, meta.className)
                                }
                                onMouseMove={(event) =>
                                  showTooltip(event, meta.label, meta.description, meta.className)
                                }
                                onMouseLeave={() => setTooltip(null)}
                              >
                                {segment.value}
                              </span>
                            )
                          })}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {entitySummary.length > 0 ? (
                            entitySummary.map(([label, values]) => {
                              const meta = getNerMeta(label)

                              return (
                                <span key={label} className={`chip ${meta.className}`}>
                                  {meta.label} · {values.length}
                                </span>
                              )
                            })
                          ) : (
                            <span className="text-sm text-slate-400">No entity.</span>
                          )}
                        </div>

                        
                      </div>
                    ) : null}
                  </article>
                </form>
              </>
            ) : (
              (() => {
                const modelPrefix = activeTab === 'ner' ? '/assets/ner/' : activeTab === 'pos' ? '/assets/pos/' : '/assets/nmt/'
                const modelGalleryItems = galleryItems.filter((g) => g.src.startsWith(modelPrefix))
                const modelState = status?.models[currentTab.model]?.state
                const tensorboardUrl = modelLinks[currentTab.model]?.tensorboard ?? ''
                const isNmt = currentTab.model === 'nmt'
                return (
                  <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
                    <article className="rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(15,21,35,0.96),rgba(13,18,30,0.9))] p-5">
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <div>
                          <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Model Info</p>
                          <h3 className="font-['Space_Grotesk'] text-2xl font-bold text-white">{currentTab.title}</h3>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-slate-300">
                          {isNmt ? (
                            <button
                              type="button"
                              className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
                              disabled={!tensorboardUrl}
                              onClick={() => {
                                if (tensorboardUrl) {
                                  window.open(tensorboardUrl, '_blank', 'noopener,noreferrer')
                                }
                              }}
                            >
                              Open TensorBoard
                            </button>
                          ) : null}
                          <span className={`status-dot ${statusTone(modelState)}`} />
                          <span>{modelState ?? 'pending'}</span>
                        </div>
                      </div>

                      <div className="grid gap-3">
                        <div className="rounded-[18px] border border-white/10 bg-slate-950/72 p-4">
                          <div className="grid gap-2 text-sm text-slate-300">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-400">Model</span>
                              <span className="text-white font-medium">{currentTab.model.toUpperCase()}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-400">Parameters</span>
                              <span className="text-white/80">—</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-400">Trainable Params</span>
                              <span className="text-white/80">—</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-400">Dataset</span>
                              <span className="text-white/80">—</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-400">Version</span>
                              <span className="text-white/80">—</span>
                            </div>
                          </div>
                        </div>

                        <p className="mt-1 text-xs uppercase tracking-[0.12em] text-slate-500">You can enrich this panel later with real metadata.</p>
                      </div>
                    </article>

                    <article className="rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(15,21,35,0.96),rgba(13,18,30,0.9))] p-5">
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <div>
                          <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Images result</p>
                          <h3 className="font-['Space_Grotesk'] text-2xl font-bold text-white">Click to fullview</h3>
                        </div>
                        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-300">
                          {modelGalleryItems.length} images
                        </span>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        {modelGalleryItems.map((item) => (
                          <button
                            key={item.src}
                            type="button"
                            className="group overflow-hidden rounded-[20px] border border-white/10 bg-slate-950/72 text-left transition hover:-translate-y-0.5 hover:border-sky-300/30"
                            onClick={() => setSelectedImage(item)}
                          >
                            <div className="aspect-[4/3] overflow-hidden bg-slate-900">
                              <img
                                src={item.src}
                                alt={item.title}
                                className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                              />
                            </div>
                            <div className="p-4">
                              <p className="font-semibold text-white">{item.title}</p>
                              <p className="mt-1 text-sm leading-6 text-slate-400">{item.description}</p>
                            </div>
                          </button>
                        ))}
                        {modelGalleryItems.length === 0 ? (
                          <p className="text-sm text-slate-400">No images for this model yet.</p>
                        ) : null}
                      </div>
                    </article>
                  </div>
                )
              })()
            )}
          </section>
        </main>
      </div>

      {isBlocking ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/82 px-4 backdrop-blur-md">
          <div className="glass-panel w-full max-w-xl rounded-[28px] p-6 sm:p-8">
            <div className="mb-6 flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#5f8cff,#4fd8bc)] font-['Space_Grotesk'] text-xl font-bold text-slate-950 shadow-[0_12px_32px_rgba(69,140,255,0.32)]">
                N
              </div>
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-sky-300">
                  NLP Studio
                </p>
                <h3 className="font-['Space_Grotesk'] text-2xl font-bold text-white">
                  {status?.status === 'error' ? 'Khong the nap day du mo hinh' : 'Dang khoi tao toan bo mo hinh'}
                </h3>
              </div>
            </div>

            <p className="mb-5 text-sm leading-6 text-slate-300">
              {status?.status === 'error'
                ? status.error ?? 'Da xay ra loi trong qua trinh tai mo hinh.'
                : 'UI se mo khoa ngay khi ca 3 mo hinh san sang. Ban co the giu man hinh nay trong khi backend tai trong nen.'}
            </p>

            <div className="mb-5 grid gap-3">
              {tabs.map((tab) => {
                const modelState = status?.models[tab.model]?.state ?? 'pending'
                const modelError = status?.models[tab.model]?.error
                return (
                  <div
                    key={tab.id}
                    className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/4 px-4 py-3"
                  >
                    <div>
                      <p className="font-medium text-white">{tab.title}</p>
                      {modelError ? <p className="mt-1 text-sm text-rose-200">{modelError}</p> : null}
                    </div>
                    <div className="flex items-center gap-3 text-sm text-slate-300">
                      {modelState === 'loading' || modelState === 'pending' ? (
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-600 border-t-sky-300" />
                      ) : (
                        <span className={`status-dot ${statusTone(modelState)}`} />
                      )}
                      <span>
                        {modelState === 'ready'
                          ? 'Ready'
                          : modelState === 'error'
                            ? 'Error'
                            : 'Loading'}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>

            <p className="text-xs uppercase tracking-[0.16em] text-slate-500">
              Trang thai duoc dong bo tu /api/status
            </p>
          </div>
        </div>
      ) : null}

      {tooltip ? (
        <div
          className="pointer-events-none fixed z-50 max-w-[280px] rounded-2xl border border-white/10 bg-slate-950/96 px-3 py-3 text-left shadow-[0_18px_40px_rgba(0,0,0,0.4)] backdrop-blur-md"
          style={{
            left: tooltip.x + 14,
            top: tooltip.y - 12,
            transform: 'translateY(-100%)',
          }}
        >
          <div className={`mb-2 h-1.5 w-12 rounded-full ${tooltip.accentClass}`} />
          <p className="text-sm font-semibold text-white">{tooltip.title}</p>
          <p className="mt-1 text-xs leading-5 text-slate-300">{tooltip.description}</p>
        </div>
      ) : null}

      {selectedImage ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 px-4 py-6 backdrop-blur-md"
          onClick={() => setSelectedImage(null)}
        >
          <div
            className="w-full max-w-5xl overflow-hidden rounded-[28px] border border-white/10 bg-slate-950 shadow-[0_28px_80px_rgba(0,0,0,0.5)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Full view</p>
                <h3 className="mt-1 font-['Space_Grotesk'] text-2xl font-bold text-white">{selectedImage.title}</h3>
              </div>
              <button
                type="button"
                className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/10"
                onClick={() => setSelectedImage(null)}
              >
                Close
              </button>
            </div>

            <div className="grid gap-0 xl:grid-cols-[1.3fr_0.7fr]">
              <div className="bg-black/20 p-4">
                <img src={selectedImage.src} alt={selectedImage.title} className="h-auto w-full rounded-[20px] object-contain" />
              </div>
              <div className="border-t border-white/10 p-5 xl:border-l xl:border-t-0">
                <p className="text-sm leading-7 text-slate-300">{selectedImage.description}</p>
                <p className="mt-4 text-xs uppercase tracking-[0.16em] text-slate-500">Source: public/assets</p>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default App