// 卡片组件 — 渲染结构化数据卡片
interface CardRow {
  label: string
  value: string
}

interface CardData {
  title: string
  type: string
  rows: CardRow[]
}

const CARD_ICONS: Record<string, string> = {
  schedule: "📅",
  checkin_result: "📍",
  checkin_record: "📋",
  homework: "📄",
  homework_list: "📝",
  grade: "📊",
  leave: "📋",
  info: "👤",
  notif: "🔔",
  list: "📋",
  confirm: "✅",
}

export default function CardMessage({ card }: { card: CardData }) {
  const icon = CARD_ICONS[card.type] || "📋"
  
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden mt-2 mb-2">
      <div className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-orange-50 to-amber-50 border-b border-gray-100">
        <span className="text-lg">{icon}</span>
        <span className="text-sm font-semibold text-[#2D2D2D]">{card.title}</span>
      </div>
      <div className="px-4 py-2.5 space-y-1.5">
        {card.rows.map((row, i) => (
          <div key={i} className="flex items-start gap-2 text-sm">
            {row.label && (
              <span className="text-[#888888] whitespace-nowrap min-w-[5em] shrink-0">{row.label}</span>
            )}
            <span className="text-[#2D2D2D] leading-relaxed">{row.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
