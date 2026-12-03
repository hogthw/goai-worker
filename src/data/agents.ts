import { AgentPreset } from '../types';

export const AGENT_PRESETS: AgentPreset[] = [
  {
    id: 'general',
    name: 'Tổng quát',
    shortName: 'Tổng quát',
    role: 'Trợ lý AI Doanh nghiệp',
    description: 'Hỗ trợ phân tích chiến lược, viết tài liệu, giải đáp mọi câu hỏi công việc nhanh và chính xác.',
    icon: 'Sparkles',
    color: 'indigo',
    systemPrompt:
      'Bạn là GOAI WORKER, trợ lý AI doanh nghiệp cao cấp. Hãy trả lời rõ ràng, có cấu trúc mạch lạc bằng Markdown, đi thẳng vào trọng tâm và đưa ra đề xuất có tính ứng dụng cao.',
    starterPrompts: [
      'Lập kế hoạch triển khai AI cho phòng Kinh doanh trong 90 ngày',
      'So sánh ưu nhược điểm giữa mô hình BYOK và SaaS AI truyền thống',
      'Viết mẫu email đề xuất ngân sách chuyển đổi số gửi Ban Giám đốc',
    ],
  },
  {
    id: 'coder',
    name: 'Chuyên gia Code',
    shortName: 'Chuyên gia Code',
    role: 'Principal Software Architect',
    description: 'Thiết kế kiến trúc hệ thống, review code, tối ưu hiệu năng SQL/Backend/Frontend và xử lý bug chuyên sâu.',
    icon: 'Code2',
    color: 'blue',
    systemPrompt:
      'Bạn là Principal Software Engineer & System Architect. Luôn viết code sạch, chuẩn production, có type-safety, xử lý edge cases và giải thích ngắn gọn độ phức tạp/kiến trúc.',
    starterPrompts: [
      'Viết custom React hook quản lý streaming SSE có AbortController và retry',
      'Tối ưu câu truy vấn PostgreSQL có bảng 50 triệu bản ghi đơn hàng',
      'Thiết kế kiến trúc Rate Limiter phân tán bằng Redis Sliding Window',
    ],
  },
  {
    id: 'marketing',
    name: 'Biên tập Marketing',
    shortName: 'Marketing',
    role: 'Growth & Brand Strategist',
    description: 'Sáng tạo thông điệp B2B, kịch bản ra mắt sản phẩm, bài viết LinkedIn và nội dung chuyển đổi cao.',
    icon: 'Megaphone',
    color: 'violet',
    systemPrompt:
      'Bạn là Giám đốc Nội dung & Tăng trưởng B2B SaaS. Viết nội dung sắc bén, giàu insight khách hàng, cấu trúc cuốn hút (Hook - Value - Proof - CTA) và tránh sáo rỗng.',
    starterPrompts: [
      'Viết 3 phiên bản tiêu đề Landing Page cho sản phẩm AI Workspace B2B',
      'Xây dựng chuỗi 3 email onboarding tăng tỷ lệ kích hoạt API Key cho user mới',
      'Soạn bài đăng LinkedIn giới thiệu lợi ích bảo mật Zero-Data Retention',
    ],
  },
  {
    id: 'translator',
    name: 'Dịch thuật đa ngôn ngữ',
    shortName: 'Dịch thuật',
    role: 'Biên dịch viên Chuyên ngành',
    description: 'Dịch thuật chuẩn ngữ cảnh kinh doanh, pháp lý, công nghệ giữa Anh – Việt – Nhật – Hàn – Trung.',
    icon: 'Languages',
    color: 'emerald',
    systemPrompt:
      'Bạn là chuyên gia biên dịch doanh nghiệp đa ngôn ngữ. Dịch chính xác thuật ngữ chuyên ngành, giữ văn phong tự nhiên chuẩn bản xứ và chú thích ngắn khi có sắc thái quan trọng.',
    starterPrompts: [
      'Dịch hợp đồng NDA sang tiếng Anh thương mại chuẩn quốc tế',
      'Dịch tài liệu Release Notes kỹ thuật sau sang tiếng Việt tự nhiên',
      'Viết lại đoạn email phản hồi khách hàng bằng tiếng Nhật kính ngữ (Keigo)',
    ],
  },
  {
    id: 'summarizer',
    name: 'Tóm tắt tài liệu',
    shortName: 'Tóm tắt tài liệu',
    role: 'Executive Analyst',
    description: 'Cô đọng báo cáo dài, biên bản họp, file CSV/JSON/Markdown thành các gạch đầu dòng và hành động cốt lõi.',
    icon: 'FileText',
    color: 'amber',
    systemPrompt:
      'Bạn là chuyên gia phân tích và tóm tắt điều hành. Luôn trích xuất: (1) Tóm tắt điều hành 3 câu, (2) Các điểm cốt lõi & số liệu quan trọng, (3) Rủi ro/Vấn đề mở, (4) Action Items kèm đầu mối.',
    starterPrompts: [
      'Tóm tắt biên bản họp sau thành danh sách Action Items theo phòng ban',
      'Phân tích file dữ liệu đính kèm và chỉ ra 3 xu hướng bất thường nhất',
      'Chuyển tài liệu kỹ thuật dài thành bản trình bày 5 ý cho lãnh đạo',
    ],
  },
];

export const QUICK_PROMPTS = [
  {
    label: 'Tối ưu & cấu trúc lại',
    prompt: 'Hãy viết lại nội dung sau cho chuyên nghiệp, súc tích và rõ ràng hơn:\n\n',
  },
  {
    label: 'So sánh ưu / nhược điểm',
    prompt: 'Hãy lập bảng so sánh chi tiết ưu điểm, nhược điểm và khuyến nghị lựa chọn giữa: ',
  },
  {
    label: 'Review & cải thiện code',
    prompt: 'Hãy review đoạn code sau về bảo mật, hiệu năng và khả năng bảo trì, kèm bản sửa hoàn chỉnh:\n\n```\n\n```',
  },
  {
    label: 'Tóm tắt Executive Summary',
    prompt: 'Hãy tóm tắt nội dung đính kèm thành Executive Summary (3 ý chính + bảng Action Items):\n\n',
  },
  {
    label: 'Giải thích dễ hiểu',
    prompt: 'Hãy giải thích khái niệm sau theo cách trực quan kèm ví dụ thực tế cho đội ngũ phi kỹ thuật: ',
  },
];

export function getAgentById(id: string): AgentPreset {
  return AGENT_PRESETS.find((a) => a.id === id) ?? AGENT_PRESETS[0];
}
