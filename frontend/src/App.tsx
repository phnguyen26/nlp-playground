import { FormEvent, useEffect, useMemo, useState, type MouseEvent } from 'react'

type TabId = 'translate' | 'pos' | 'ner'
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
  entities: Record<string, string[]>
}

type ResultMap = {
  translate: string | null
  pos: PosResponse | null
  ner: Record<string, string[]> | null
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

const tabOrder: TabId[] = ['translate', 'pos', 'ner']

const tabs: Array<{
  id: TabId
  model: ModelKey
  title: string
  subtitle: string
  placeholder: string
}> = [
  {
    id: 'translate',
    model: 'nmt',
    title: 'Dịch máy',
    subtitle: 'Dịch Anh - Việt bằng mô hình seq2seq ONNX.',
    placeholder: 'Type English text to translate into Vietnamese...',
  },
  {
    id: 'pos',
    model: 'pos',
    title: 'Gắn nhãn từ loại',
    subtitle: 'Phân tích từ loại theo từng token ngay sau khi bạn dừng gõ.',
    placeholder: 'Nhập câu cần gắn nhãn từ loại...',
  },
  {
    id: 'ner',
    model: 'ner',
    title: 'NER y tế',
    subtitle: 'Nhận diện thực thể y khoa trực tiếp trên văn bản gốc.',
    placeholder: 'Nhập mô tả bệnh án, đơn thuốc hoặc ghi chú lâm sàng...',
  },
]

const examples: Record<TabId, string[]> = {
  translate: [
    'The patient should stay under observation overnight.',
    'Please take this medicine twice a day after meals.',
    'He was admitted to the emergency department this morning.',
  ],
  pos: [
    'Bac si kham benh nhan tai phong cap cuu vao buoi sang.',
    'Toi dang xay dung mot ung dung xu ly ngon ngu tu nhien.',
    'He thong tu dong du doan sau khi nguoi dung dung go phim.',
  ],
  ner: [
    'Benh nhan nu 45 tuoi duoc chan doan viem phoi, co trieu chung sot cao va ho khan, duoc ke don Amoxicillin 500mg, uong 2 lan moi ngay.',
    'Bac si chi dinh chup X-quang phoi va dieu tri bang Paracetamol 500mg khi sot cao.',
    'Nguoi benh nam 62 tuoi than dau nguc, kho tho, co tien su tang huyet ap.',
  ],
}

const initialInputs: Record<TabId, string> = {
  translate: examples.translate[0],
  pos: examples.pos[0],
  ner: examples.ner[0],
}

const nerLabelMeta: Record<string, { label: string; description: string; className: string }> = {
  DISEASESYMTOM: {
    label: 'Bệnh lý / triệu chứng',
    description: 'Dấu hiệu, triệu chứng hoặc tình trạng bệnh lý được nhắc tới trong câu.',
    className: 'border-rose-200/90 bg-rose-400/35 text-white shadow-[0_0_0_1px_rgba(251,113,133,0.14)]',
  },
  DRUGCHEMICAL: {
    label: 'Thuốc / hoá chất',
    description: 'Tên thuốc, hoạt chất, hoặc thành phần hoá học liên quan đến điều trị.',
    className: 'border-sky-200/90 bg-sky-400/35 text-white shadow-[0_0_0_1px_rgba(96,165,250,0.14)]',
  },
  TREATMENT: {
    label: 'Điều trị',
    description: 'Phác đồ, thủ thuật hoặc chỉ định điều trị được áp dụng cho người bệnh.',
    className: 'border-cyan-200/90 bg-cyan-400/35 text-white shadow-[0_0_0_1px_rgba(34,211,238,0.14)]',
  },
  DIAGNOSTICS: {
    label: 'Chẩn đoán / xét nghiệm',
    description: 'Kết quả chẩn đoán, kỹ thuật xét nghiệm hoặc phương tiện dùng để kiểm tra.',
    className: 'border-amber-200/90 bg-amber-400/35 text-white shadow-[0_0_0_1px_rgba(251,191,36,0.14)]',
  },
  DATETIME: {
    label: 'Thời gian',
    description: 'Mốc thời gian, ngày tháng, giờ giấc hoặc khoảng thời gian.',
    className: 'border-violet-200/90 bg-violet-400/35 text-white shadow-[0_0_0_1px_rgba(167,139,250,0.14)]',
  },
  AGE: {
    label: 'Tuổi tác',
    description: 'Số tuổi hoặc cụm từ mô tả độ tuổi của người bệnh.',
    className: 'border-lime-200/90 bg-lime-400/35 text-white shadow-[0_0_0_1px_rgba(163,230,53,0.14)]',
  },
  GENDER: {
    label: 'Giới tính',
    description: 'Giới tính hoặc cách diễn đạt liên quan đến giới tính của người bệnh.',
    className: 'border-fuchsia-200/90 bg-fuchsia-400/35 text-white shadow-[0_0_0_1px_rgba(232,121,249,0.14)]',
  },
  UNITCALIBRATOR: {
    label: 'Đơn vị đo',
    description: 'Đơn vị gắn với xét nghiệm, chỉ số hoặc liều lượng.',
    className: 'border-emerald-200/90 bg-emerald-400/30 text-white shadow-[0_0_0_1px_rgba(52,211,153,0.14)]',
  },
  ORGAN: {
    label: 'Cơ quan',
    description: 'Bộ phận cơ thể hoặc cơ quan được nhắc tới trong văn bản y khoa.',
    className: 'border-indigo-200/90 bg-indigo-400/32 text-white shadow-[0_0_0_1px_rgba(129,140,248,0.14)]',
  },
  OCCUPATION: {
    label: 'Nghề nghiệp',
    description: 'Nghề hoặc vai trò công việc của cá nhân.',
    className: 'border-teal-200/90 bg-teal-400/30 text-white shadow-[0_0_0_1px_rgba(45,212,191,0.14)]',
  },
  LOCATION: {
    label: 'Địa điểm',
    description: 'Nơi chốn, cơ sở y tế hoặc vị trí địa lý được đề cập.',
    className: 'border-blue-200/90 bg-blue-400/30 text-white shadow-[0_0_0_1px_rgba(96,165,250,0.14)]',
  },
  MEDDEVICETECHNIQUE: {
    label: 'Thiết bị / kỹ thuật y tế',
    description: 'Thiết bị, phương tiện hoặc kỹ thuật y học được dùng trong chăm sóc.',
    className: 'border-cyan-200/90 bg-cyan-300/30 text-white shadow-[0_0_0_1px_rgba(34,211,238,0.14)]',
  },
  PERSONALCARE: {
    label: 'Chăm sóc cá nhân',
    description: 'Hoạt động chăm sóc, vệ sinh hoặc theo dõi sức khoẻ cá nhân.',
    className: 'border-rose-200/90 bg-rose-300/30 text-white shadow-[0_0_0_1px_rgba(244,114,182,0.14)]',
  },
  PREVENTIVEMED: {
    label: 'Dự phòng',
    description: 'Biện pháp phòng ngừa, thuốc dự phòng hoặc can thiệp dự phòng.',
    className: 'border-emerald-200/90 bg-emerald-300/30 text-white shadow-[0_0_0_1px_rgba(74,222,128,0.14)]',
  },
  FOODDRINK: {
    label: 'Thực phẩm / đồ uống',
    description: 'Món ăn, đồ uống hoặc thành phần dinh dưỡng có liên quan.',
    className: 'border-orange-200/90 bg-orange-400/30 text-white shadow-[0_0_0_1px_rgba(251,146,60,0.14)]',
  },
  SURGERY: {
    label: 'Phẫu thuật',
    description: 'Thủ thuật hoặc can thiệp phẫu thuật được nhắc tới trong câu.',
    className: 'border-pink-200/90 bg-pink-400/30 text-white shadow-[0_0_0_1px_rgba(244,114,182,0.14)]',
  },
  ORGANIZATION: {
    label: 'Tổ chức',
    description: 'Tên cơ quan, bệnh viện, đơn vị hay tổ chức y tế.',
    className: 'border-slate-200/90 bg-slate-400/30 text-white shadow-[0_0_0_1px_rgba(148,163,184,0.14)]',
  },
  TRANSPORTATION: {
    label: 'Phương tiện di chuyển',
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
    return null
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
  }

  if (tabId === 'translate') {
    return (
      <svg {...commonProps}>
        <path d="M4 5h8" />
        <path d="M8 5c0 5-2 8-5 10" />
        <path d="m5 11 3 3 3-3" />
        <path d="M14 7h6" />
        <path d="m17 7-3 10" />
        <path d="m15 13 4 4 3-4" />
      </svg>
    )
  }

  if (tabId === 'pos') {
    return (
      <svg {...commonProps}>
        <path d="M4 7h10" />
        <path d="M4 12h6" />
        <path d="M4 17h8" />
        <path d="M17 7h3v3" />
        <path d="m20 7-6 6" />
      </svg>
    )
  }

  return (
    <svg {...commonProps}>
      <path d="M12 6v12" />
      <path d="M6 12h12" />
      <path d="M8 8h.01" />
      <path d="M16 16h.01" />
      <circle cx="12" cy="12" r="9" />
    </svg>
  )
}

function App() {
  const [activeTab, setActiveTab] = useState<TabId>('ner')
  const [inputs, setInputs] = useState(initialInputs)
  const [status, setStatus] = useState<StatusResponse | null>(null)
  const [results, setResults] = useState<ResultMap>({
    translate: null,
    pos: null,
    ner: null,
  })
  const [pending, setPending] = useState<Record<TabId, boolean>>({
    translate: false,
    pos: false,
    ner: false,
  })
  const [errors, setErrors] = useState<Record<TabId, string | null>>({
    translate: null,
    pos: null,
    ner: null,
  })
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)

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

    const endpoint = tabId === 'translate' ? 'translate' : tabId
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

      if (tabId === 'translate') {
        const translation = (payload as { translation: string }).translation
        setResults((current: ResultMap) => ({ ...current, translate: translation }))
      }

      if (tabId === 'pos') {
        setResults((current: ResultMap) => ({ ...current, pos: payload as PosResponse }))
      }

      if (tabId === 'ner') {
        setResults((current: ResultMap) => ({ ...current, ner: (payload as NerResponse).entities }))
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
    return chunkText(inputs.ner, results.ner ?? {})
  }, [inputs.ner, results.ner])

  const entitySummary = useMemo(() => {
    return (Object.entries(results.ner ?? {}) as Array<[string, string[]]>)
      .filter(([label]) => label !== '0')
      .sort(
      (left, right) => right[1].length - left[1].length,
    )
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

  const statusText =
    status?.status === 'ready'
      ? 'San sang'
      : status?.status === 'error'
        ? 'Loi tai mo hinh'
        : 'Dang tai mo hinh'

  const isBlocking = status?.status !== 'ready'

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
                  <h1 className="font-['Space_Grotesk'] text-2xl font-bold tracking-tight text-white sm:text-[2rem]">
                    NLP Studio
                  </h1>
                  <p className="mt-1 text-sm text-slate-400">
                    Bo cong cu xu ly ngon ngu tu nhien
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 self-start rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300 lg:self-center">
              <span className={`status-dot ${statusTone(status?.status)}`} />
              <span>{statusText}</span>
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

        <main className="grid gap-5">
          <section className="glass-panel rounded-[28px] p-5 sm:p-6">
            <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-sky-300">
                  {currentTab.title}
                </p>
                <h2 className="font-['Space_Grotesk'] text-2xl font-bold tracking-tight text-white sm:text-4xl">
                  {currentTab.subtitle}
                </h2>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/4 px-4 py-3 text-sm text-slate-300">
                Tu dong du doan sau 450ms khi ban dung go phim
              </div>
            </div>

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
                      Dau vao
                    </p>
                    <p className="text-sm text-slate-400">
                      Nhap van ban va he thong se cap nhat ket qua tu dong.
                    </p>
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200">
                    {currentText.trim().length} ky tu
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
                      ? 'Dang xu ly du lieu...'
                      : errors[activeTab]
                        ? 'Co loi trong lan du doan gan nhat.'
                        : 'San sang cap nhat ket qua moi.'}
                  </span>

                  <button
                    type="submit"
                    disabled={isBlocking || pending[activeTab] || currentText.trim().length === 0}
                    className="inline-flex items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#4f8cff,#3b82f6)] px-5 py-3 text-sm font-semibold text-white shadow-[0_18px_32px_rgba(59,130,246,0.32)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {pending[activeTab] ? 'Dang chay...' : 'Chay mo hinh'}
                  </button>
                </div>
              </label>

              <article className="rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(15,21,35,0.96),rgba(13,18,30,0.9))] p-5">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                      Ket qua
                    </p>
                    <p className="text-sm text-slate-400">
                      {activeTab === 'translate'
                        ? 'Ban dich duoc lam moi theo cau dang nhap.'
                        : activeTab === 'pos'
                          ? 'Nhan tu loai hien thi tren tung token.'
                          : 'Thuc the y te duoc to mau truc tiep trong cau.'}
                    </p>
                  </div>
                  <span className="rounded-full border border-sky-400/20 bg-sky-500/10 px-3 py-2 text-sm text-sky-100">
                    {activeTab === 'translate'
                      ? '1 output'
                      : activeTab === 'pos'
                        ? `${posPairs.length} token`
                        : `${entitySummary.reduce((sum, [, values]) => sum + values.length, 0)} thuc the`}
                  </span>
                </div>

                {errors[activeTab] ? (
                  <div className="mb-4 rounded-2xl border border-rose-300/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
                    {errors[activeTab]}
                  </div>
                ) : null}

                {activeTab === 'translate' ? (
                  <div className="grid gap-4">
                    <div className="rounded-[22px] border border-white/10 bg-slate-950/72 p-5">
                      <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                        Ban dich
                      </p>
                      <p className="min-h-[220px] whitespace-pre-wrap text-lg leading-8 text-slate-100">
                        {results.translate ?? 'Ket qua dich se xuat hien tai day.'}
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
                          <p className="text-sm text-slate-400">Ket qua POS se hien thi tai day.</p>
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

                        if (!meta) {
                          return <span key={`${segment.value}-${segment.label}-${index}`}>{segment.value}</span>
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
                        <span className="text-sm text-slate-400">Khong co thuc the nao duoc nhan dien.</span>
                      )}
                    </div>
                  </div>
                ) : null}
              </article>
            </form>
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
    </div>
  )
}

export default App