# LexiCore

Ứng dụng học ngôn ngữ cá nhân — tập trung vào từ vựng chủ động, luyện tập cách khoảng (spaced repetition), và đọc hiểu song ngữ có trợ giúp của AI.

- **App mobile:** Flutter (Android/iOS) — repo gốc (`lib/`, `android/`, `ios/`).
- **Web:** app React/Next.js ở [`apps/web/`](apps/web/), deploy trên Firebase App Hosting. (Flutter Web đã ngừng từ 2026-09-05.)
- Cả hai dùng chung Firebase (Firestore + Auth) và Cloud Functions proxy cho AI.

> Dự án cá nhân — dành cho người Việt học tiếng Anh, Trung, Nhật, Hàn.

---

## Tính năng

### Tra từ thông minh (Dictionary / Lookup)
- Nhận dạng tự động loại đầu vào: từ đơn, cụm từ (phrase), hoặc câu
- Tra cứu qua **Free Dictionary API** (tiếng Anh offline-first) hoặc **AI** (các ngôn ngữ khác)
- Phiên âm IPA, nghĩa tiếng Việt, ví dụ ngữ cảnh, gợi ý chủ đề
- Dịch câu sang tiếng Việt tức thì
- Gợi ý từ ngẫu nhiên theo ngữ cảnh hiện tại ("Discover Word")
- 8 ngữ cảnh học tập: General, Business, Technology, Travel, Food & Drink, Health, Academic, Social/Casual
- Text-to-Speech cho 5 ngôn ngữ (EN, ZH, KO, JA, VI)

### Ngân hàng từ vựng (Vocabulary Bank)
- Lưu từ trực tiếp từ màn hình tra từ với một thao tác
- Ghi chú cá nhân (personal notes) cho từng từ
- Gán nhiều chủ đề (topics) cho mỗi từ
- Quản lý chủ đề: tạo mới, đổi tên, xóa
- Ô tìm kiếm (khớp trên từ hoặc nghĩa) + lọc theo **Cần ôn hôm nay**, chủ đề, và cấp độ CEFR (A1–C2) — bộ lọc giống hệt nhau trên cả app Flutter và web
- Xem chi tiết, sửa, xóa từ
- **Hiệu chỉnh** (web): trong ô chi tiết của một từ, AI tra lại từ đó (dựa vào nghĩa và ví dụ đã lưu để hiểu đúng ngữ cảnh) rồi mở cửa sổ sửa với bản đề xuất — IPA, nghĩa, định nghĩa, từ đồng nghĩa, cấp độ CEFR; ví dụ cũ được giữ, ví dụ mới thêm vào sau; lịch ôn, ngày tạo, ghi chú và chủ đề đã chọn giữ nguyên. Dùng cho mọi từ, kể cả từ lưu sơ sài trước đây
- **Từ lưu từ Hội thoại, Chuẩn bị tình huống, Phỏng vấn** (web) đầy đủ như từ tra ở Tra từ: AI tra cụm đó (IPA, định nghĩa, từ đồng nghĩa, chủ đề, CEFR, ví dụ — câu của buổi học giữ làm ví dụ đầu) rồi mở cửa sổ sửa trước khi lưu; danh sách còn ≥ 3 từ chưa lưu thì có nút **Lưu tất cả** (tra cả danh sách trong một lần gọi AI, lưu thẳng). Tra lỗi thì vẫn có thể **Lưu bản cơ bản**

### Luyện tập cách khoảng (Spaced Repetition Practice)
- Thuật toán **SM-2** tính lịch ôn tập tối ưu
- **Kiểu bài chọn mỗi phiên tại màn Ôn tập** (không lưu, luôn mặc định Flashcard khi mở lại) — cả 2 nền tảng:
  - **Flashcard** (mặc định) — toàn bộ phiên chỉ dùng flashcard, không gọi AI
  - **Trộn AI** — mỗi phiên tự bốc ngẫu nhiên 1 tỉ lệ AI trong khoảng 20–80%, dùng cố định cho cả phiên đó
  - **Gõ từ** (chỉ web) — xem nghĩa + định nghĩa (che từ) rồi gõ đầy đủ từ/cụm từ; dòng gợi ý độ dài, lộ sẵn chữ theo trình độ (A1–A2 không lộ), chữ gõ lấp vào dòng gợi ý; 3 lần Gợi ý chữ rồi Nghe phát âm (nghe lại được) và Bỏ qua; Enter để chấm (đúng hiện xanh / sai hiện đỏ + đáp án), Enter lần nữa (hoặc nút Tiếp tục) để sang từ mới; Tab = nút Gợi ý (gợi ý chữ, rồi Nghe phát âm), sau khi chấm Tab phát lại âm; tự phát âm khi lộ đáp án; dùng gợi ý = tính chưa nhớ; thống kê cuối phiên chia 3 nhóm (Tự nhớ được / Đúng nhờ gợi ý / Sai hoặc bỏ qua); không gồm câu (sentence). Sau khi chấm, nút loa phát lại âm (bấm được trên điện thoại).
  - **Gõ câu** (chỉ web, cần AI key, chỉ tiếng Anh) — AI viết câu tiếng Việt xoay quanh từ đến hạn (theo lô 10 câu, các lô sau viết ngầm), bạn dịch sang tiếng Anh; gợi ý theo bước Từ vựng → Cách chia → Kiểm tra giữa chừng; Nghe đáp án (quá 2 lần thì không tính); phím tắt: Enter = Kiểm tra / Tiếp tục, Tab = Nghe, Alt+S (Mac: Option+S) = Gợi ý; chấm ngay trên máy theo đáp án + các cách dịch được chấp nhận; dùng gợi ý Từ vựng, sai hoặc bỏ qua = ôn lại sớm, nghe quá 2 lần = không ghi lịch ôn; thống kê cuối phiên chia 3 cột (Đạt / Đúng nhờ gợi ý / Chưa đạt hoặc bỏ qua) kèm nút Nghe câu mẫu; mục đã lưu dạng cả câu (sentence) không được dùng làm từ chính
- Khi ở chế độ Trộn AI, tự động tạo bài tập bằng AI theo cấp độ CEFR của từng từ — **giống nhau trên cả app Flutter và web**:
  - **Multiple Choice** (A1/A2)
  - **Fill in the Blank** (B1/B2)
  - **Translation** (C1/C2) — tự chấm (Đúng rồi / Sai rồi)
  - **Flashcard** — luôn dùng cho từ chưa ôn lần nào, khi chưa có API key, và làm fallback khi AI lỗi (kể cả ở chế độ Trộn AI)
- Phiên luyện tập có điểm số và tổng kết kết quả
- Bộ lọc luyện tập theo cấp độ CEFR mục tiêu
- **Chọn trình độ thống nhất (web):** mọi bộ chọn trình độ có **Tất cả** (trộn đều mọi cấp) và **Tối đa X** (gồm X và các cấp thấp hơn, cấp càng gần X càng xuất hiện nhiều — vd Tối đa B2: A1:A2:B1:B2 = 1:2:3:4). Áp dụng cho Ôn tập và Đọc song ngữ (bốc từ), và độ khó nội dung AI viết ở Hội thoại, Chuẩn bị tình huống, Nghe hiểu, Đọc song ngữ (Tất cả = mỗi lần tạo bốc ngẫu nhiên một cấp).

### Luyện đọc (Reading Practice)
Hub với 4 tính năng con (truy cập qua tab "Luyện tập" → card "Luyện đọc"). Chọn một loại ngay trên hub sẽ mở luôn các tùy chọn (ngôn ngữ / chủ đề / cấp độ / số từ hoặc Economy Vol) + nút "Tạo bài luyện" / "Lấy bài có sẵn" ngay tại đó — không còn màn hình cài đặt riêng:

- **Đọc & gõ (Bilingual Reading Practice)**
  - AI tạo đoạn văn 4–6 câu sử dụng từ vựng trong ngân hàng của bạn
  - Giao diện song ngữ: câu tiếng mục tiêu + dịch tiếng Việt
  - Luyện gõ từng câu — tính WPM (từ/phút) và độ chính xác
  - Tô màu từ vựng đã học xuất hiện trong đoạn văn
  - Màn hình kết quả: độ chính xác tổng, WPM, danh sách từ đã thực hành
- **Part 5 — Điền câu (TOEIC Incomplete Sentences)**
  - AI tạo 15 câu điền từ/ngữ pháp trắc nghiệm 4 đáp án, độc lập với Vocab Bank
  - Hiệu chỉnh độ khó theo **Economy TOEIC Vol 2–5** (chọn nhiều mức cùng lúc, không chọn = tất cả)
  - Trả lời hết 15 câu rồi mới nộp bài; kết quả hiện điểm X/15, giải thích đúng/sai từng câu, gợi ý từ mới
  - Không ảnh hưởng SM-2 — không có từ vựng cụ thể nào để gắn điểm vào
- **Part 6 — Điền đoạn văn (TOEIC Text Completion)**
  - AI tạo 3 đoạn văn ngắn (email/thông báo/thư...), mỗi đoạn 4 chỗ trống trắc nghiệm — luôn có ít nhất 1 chỗ trống dạng "chọn câu phù hợp nhất" mỗi đoạn
  - Cùng cơ chế Economy TOEIC Vol 2–5, trả lời hết 12 câu rồi nộp bài, kết quả X/12 kèm giải thích từng câu và gợi ý từ mới
  - Không ảnh hưởng SM-2
- **Part 7 — Đọc hiểu (TOEIC Reading Comprehension)**
  - AI tạo 2 đoạn văn đơn (3–4 câu hỏi/đoạn) + 1 bộ đoạn văn đôi (2 văn bản liên quan, 5 câu hỏi, ít nhất 1 câu cần đối chiếu cả 2 văn bản) — tổng ~11–13 câu/phiên
  - Cùng cơ chế Economy TOEIC Vol 2–5, trả lời hết rồi nộp bài, kết quả X/N (N tính động theo số câu thực tế) kèm giải thích từng câu và gợi ý từ mới
  - Không ảnh hưởng SM-2

**Lưu / dùng lại bài AI** (cả 4 loại Luyện đọc + 2 loại Luyện nghe): màn hình kết quả có nút **"Lưu bài"**, màn hình chọn bài có nút **"Lấy bài có sẵn"** — bốc ngẫu nhiên một bài đã lưu khớp bộ lọc hiện tại (chủ đề / cấp độ / số từ / Economy Vol / độ khó) thay vì gọi AI tạo bài mới. Bài đã lưu nằm ở Firestore `users/{uid}/reading_exercises` + `users/{uid}/listening_exercises`, **dùng chung shape với web** nên một bài lưu trên nền tảng này mở được ở nền tảng kia. Với Đọc & gõ, các từ chưa từng dùng trong bài đã lưu được ưu tiên khi tạo bài mới (`prioritizeUnusedWords`) để bài không lặp từ.

### Luyện nghe (Listening Practice)
Hub với 2 tính năng con (truy cập qua tab "Luyện tập" → card "Luyện nghe"), dùng chung `TtsService`, giờ phát qua Cloud Function Piper tự host (giống web) thay vì flutter_tts on-device — chỉ hỗ trợ Tiếng Việt và English (Piper chưa có giọng cho Trung/Hàn/Nhật). Như hub Luyện đọc, chọn một loại sẽ mở các tùy chọn ngay trong hub:

- **Nghe chép (dictation)** — AI tạo một câu vừa-dài dùng ~2 từ từ Vocab Bank; nghe (không tự phát, phải bấm) rồi gõ lại chính xác
  - **3 mức độ** (chọn mỗi phiên luyện tập, mặc định Khó):
    - **Dễ** — điền 2 ô trống 1-từ rời rạc, phần còn lại của câu hiện sẵn (dạng điền khuyết)
    - **Trung bình** — điền 1 cụm từ liên tục (~35% số từ của câu), phần còn lại hiện sẵn
    - **Khó** — chép lại toàn bộ câu từ trí nhớ, không hiện gì (mù hoàn toàn)
  - Nghe lại không giới hạn số lần, nhưng mỗi lần nghe lại trừ 5% điểm — áp dụng cho cả 3 mức độ
  - **Thanh trượt tua theo từ** (không có audio file để tua theo thời gian — TTS luôn đọc từ điểm tua tới hết câu): kéo thả trừ 1-5% tùy tỷ lệ câu sẽ được nghe lại (kéo về gần đầu câu bị trừ nhiều hơn kéo về gần cuối câu, chống việc dùng tua thay thế Nghe lại với giá rẻ); lần nghe đầu tiên của phiên luôn miễn phí dù qua nút Phát hay slider
  - Chấm điểm cập nhật **SM-2** cho các từ vựng xuất hiện trong câu — khác với Luyện đọc & gõ (không ảnh hưởng SM-2). Dễ/Trung bình chấm theo số ô điền đúng (không phân biệt hoa/thường); Khó chấm theo từng ký tự — cùng công thức trừ điểm và cùng ngưỡng quy đổi SM-2
  - Màn hình kết quả: điểm số, số lần nghe lại, **số lần tua** (kèm % bị trừ), thời gian; Khó hiện phần gõ tô màu đối chiếu ký tự, Dễ/Trung bình hiện lại đúng đoạn điền khuyết với từng ô tô xanh (đúng)/đỏ kèm đáp án đúng (sai)
  - Lọc theo Ngôn ngữ / Chủ đề (Topic tag) / Cấp độ, tối thiểu 2 từ khớp bộ lọc
- **Nghe hiểu (TOEIC-style comprehension)** — AI tạo ngẫu nhiên một hội thoại 2 người (nhãn "A"/"B", đổi cao độ giọng để phân biệt) hoặc một bài nói 1 người, cộng đúng 3 câu hỏi trắc nghiệm 4 đáp án (ý chính/chi tiết/ý ngụ ý — không điền từ), bằng ngôn ngữ mục tiêu giống TOEIC thật
  - Điều khiển nghe theo từng lượt: ⏮ lượt trước / ▶️⏸ phát-dừng / ⏭ lượt sau / 🔁 phát lại từ đầu
  - **Thanh trượt tua theo từ, xuyên suốt toàn bộ bài** (nhiều lượt thoại nối lại) — kéo qua ranh giới lượt tự chuyển lượt + đổi cao độ giọng tương ứng; bổ sung cho các nút điều khiển trên, không thay thế
  - Nghe lại/tua thoải mái, **không trừ điểm** (khác Nghe chép) — mục tiêu là luyện hiểu, không phải áp lực thi 1 lần
  - Trả lời cả 3 câu rồi mới nộp bài; kết quả hiện điểm X/3, phân tích từng câu, và toàn bộ bản ghi hội thoại/bài nói
  - Lọc theo Ngôn ngữ / Chủ đề (**AppContext** — Business/Travel/...) / Cấp độ — không cần Vocab Bank, không có ngưỡng số từ tối thiểu
  - **Không ảnh hưởng SM-2** — không có từ vựng cụ thể nào để gắn điểm vào

### Phỏng vấn tiếng Anh (English Interview Practice — web only)
- **Luyện phỏng vấn bằng giọng nói** — AI hỏi theo kế hoạch (dựa trên vị trí, cấp độ, CV PDF/DOCX và JD)
- Hỏi xoáy tối đa 1 lần mỗi câu hỏi
- Chấm cuối buổi (5 tiêu chí, sửa lỗi theo từ, câu trả lời gợi ý, lưu cụm từ vào Ngân hàng từ vựng)
- STT: Whisper `small` (faster-whisper) chạy trên Cloud Run `tts-stt`, tự nhận diện tiếng Anh/tiếng Việt theo từng đoạn (nghiêng về tiếng Anh) và nhận gợi ý ngữ cảnh (vị trí, câu hỏi hiện tại) để nghe đúng tên riêng; có nút **Nghe lại giọng tôi** (ghi âm chỉ giữ trong bộ nhớ trình duyệt, nghe được cả trước khi gửi)
- **Lưu & thoát / Tiếp tục** (cả Phỏng vấn và Hội thoại) — tiến độ lưu lên Firestore sau mỗi lượt; nút **Lưu & thoát** giữ cả câu đang soạn rồi rời phiên mà không chấm điểm. Các buổi dở dang trong 14 ngày gần nhất hiện ở mục **Đang dở** trên trang thiết lập (kèm tiến độ, nút **Tiếp tục** / **Bỏ**), mở lại được trên mọi máy. Ghi âm "Nghe lại giọng tôi" không theo sang máy khác vì chỉ giữ trong bộ nhớ trình duyệt.
- Chỉ trên web (React) không có trên app Flutter
- **Hội thoại tiếng Anh (web):** trò chuyện với AI bằng giọng nói hoặc gõ, về một chủ đề tự do hoặc nhập vai một tình huống có mục tiêu; gợi ý sửa câu và gợi ý cách nói theo yêu cầu (kèm giải thích "Tại sao?" bằng tiếng Việt cho thì, giới từ, trật tự từ, cụm cố định — ở gợi ý cách nói thì bấm mới mở), báo cáo cuối buổi với lỗi lặp lại (kèm một câu quy tắc dễ nhớ), câu đáng sửa (kèm "Tại sao?" cho từng chỗ sửa) và cụm từ lưu vào Ngân hàng từ vựng; chỗ nhận dạng giọng nói nghe nhầm (từ phát âm gần giống nhưng vô nghĩa trong ngữ cảnh) không bị tính là lỗi. Lời thoại của AI kèm sẵn bản dịch tiếng Việt (bấm dịch hiện ngay) và có nút **Nghe lại giọng tôi**, dùng chung bộ STT với Phỏng vấn.
- **Chuẩn bị tình huống (web):** gõ tình huống sắp gặp bằng tiếng Việt (VD: "Tôi chuẩn bị báo cáo với khách hàng về task A"), chọn trình độ, AI tạo một bộ tài liệu được lưu lại: kịch bản hội thoại mẫu (nghe từng câu, bấm Dịch), 5–8 mẫu câu hay dùng (tô sáng trong kịch bản, kèm "Tại sao?" bằng tiếng Việt) và 6–10 từ/cụm từ mới lưu được vào Ngân hàng từ vựng. Nút **Luyện nhập vai tình huống này** mở Hội thoại với persona/mục tiêu điền sẵn. Bộ mới tránh lặp mẫu câu/từ đã học và lồng 1–2 lỗi hay mắc đang đến hạn thành thẻ mẫu câu.
  - Bộ mới nối tiếp câu chuyện của các bộ trước có liên quan: khi bật **Dùng trí nhớ**, AI xem bản tóm tắt ngắn (tối đa 400 ký tự, lưu kèm mỗi bộ) của tối đa 50 bộ gần nhất và chỉ dùng bộ liên quan tới mô tả — vd chuỗi "khoá học làm game" buổi 1, 2, 3…. Mục **Lịch sử** hiện toàn bộ các bộ (20 bộ/trang, nút **Xem thêm**) với ô tìm kiếm không phân biệt hoa thường và dấu (tìm theo tiêu đề, tình huống, tóm tắt). Thiết kế: `docs/superpowers/specs/2026-11-11-prep-continuity-design.md`; kế hoạch: `docs/superpowers/plans/2026-11-11-prep-continuity.md`.
- **Trí nhớ người học (web, Hội thoại + Phỏng vấn):** AI nhớ những gì bạn đã chia sẻ theo từng chủ đề nên buổi Hội thoại sau về cùng chủ đề (VD: cùng một địa điểm du lịch) hỏi khía cạnh khác thay vì lặp lại; một danh sách lỗi hay mắc dùng chung cho cả hai tính năng, ôn kiểu SM-2 ("Đang luyện" -> "Đã quen" sau 3 lần dùng đúng liên tiếp) và được đưa vào buổi sau làm mục tiêu luyện (Hội thoại tối đa 3, Phỏng vấn tối đa 2). Trang **AI nhớ gì về bạn** tại `/conversation/memory` cho xem và xoá từng mục. Trí nhớ chỉ cập nhật một lần mỗi buổi, lúc chấm điểm (kể cả **Chấm lại**); **Lưu & thoát** không cập nhật trí nhớ. Bộ nhớ chia hai: Hội thoại/Phỏng vấn (chuyện thật bạn kể) và Chuẩn bị tình huống (mẫu câu, từ đã học qua các bộ và diễn biến nhập vai của từng bộ); danh sách lỗi hay mắc dùng chung. Mỗi màn bắt đầu có công tắc **Dùng trí nhớ** (tắt thì AI không thấy trí nhớ, nhưng vẫn ghi nhớ sau buổi).

### Quét từ vựng (Word Radar)
Trên app Flutter: tab "Luyện tập" → card "Quét từ vựng". Trên web: mục **"Quét từ vựng"** riêng trên sidebar (ngang hàng với "Đọc", không còn nằm trong hub Đọc).

- Dán bất kỳ văn bản nào (bài báo, tin nhắn...) vào ô nhập (tối đa 3000 ký tự), bấm "Quét"
- **Highlight từ đã học** — quét cục bộ (không cần AI), so khớp chuỗi con không phân biệt hoa/thường với Vocab Bank; hiện ngay lập tức, hoạt động cả khi tắt AI
- Bấm vào từ đã highlight để mở thẳng trang chi tiết từ đó trong Vocab Bank
- **Gợi ý từ mới** (cần API key AI) — 1 lần gọi AI duy nhất, loại trừ các từ đã có trong Vocab Bank, trả về đầy đủ IPA/nghĩa/định nghĩa/từ đồng nghĩa/ví dụ/chủ đề gợi ý/cấp độ CEFR cho mỗi từ
- Bấm "Lưu" trên gợi ý để mở sheet lưu từ y hệt luồng tra từ ở tab Dictionary (chỉnh sửa nghĩa, chọn chủ đề, ghi chú trước khi lưu)
- **Bản dịch tiếng Việt** của toàn bộ đoạn văn (cùng 1 lần gọi AI ở trên) — cũng highlight nghĩa tiếng Việt của các từ đã học trong bản dịch (chỉ hiển thị, không bấm được)
- Không ảnh hưởng SM-2 cho tới khi người dùng chủ động lưu một từ gợi ý

### Kiến thức (Knowledge Notes)
Thư viện tham khảo ngữ pháp / cấu trúc câu theo ngôn ngữ (truy cập qua tab "Luyện tập" → card "Kiến thức"). Chỉ để tra cứu — **không có SM-2**, không tạo flashcard/bài luyện từ ghi chú.

- **Sắp xếp theo nhóm cố định của từng ngôn ngữ** (do app định nghĩa, người dùng không sửa) — ví dụ tiếng Anh: Thì, Câu điều kiện, Mệnh đề quan hệ, Câu bị động, Câu tường thuật, Động từ khuyết thiếu, Danh động từ & Nguyên mẫu, Mạo từ & Danh từ, Giới từ, Liên từ & Nối câu, Cấu trúc nói thông dụng, Khác. Mỗi ngôn ngữ (Anh/Trung/Nhật/Hàn/Việt) có bộ nhóm riêng; nhóm "Khác" là chỗ chứa những gì không khớp nhóm nào. Ngôn ngữ hiển thị bám theo ngôn ngữ mục tiêu trong Cài đặt (giống Ngân hàng từ).
- **Thẻ (tags) tự do** để cắt lát chéo nhóm (`#toeic`, `#hay-nhầm`, `#văn-nói`) — so khớp bỏ dấu.
- **Ghi chú có cấu trúc**, tự viết tay hoặc nhờ AI soạn, gồm các trường: tiêu đề, tóm tắt (1–2 câu), giải thích, mẫu câu (`patterns`, hiển thị nguyên văn), ví dụ song ngữ (`{text, translation}`, tô màu từ đã học), lỗi thường gặp (`pitfalls`), nhóm, thẻ, cấp độ CEFR, ngôn ngữ. Định dạng duy nhất trong phần giải thích và mỗi mục "lỗi thường gặp": `**đậm**` và ngắt đoạn bằng `\n\n` — không hỗ trợ Markdown nào khác.
- **"Nhờ AI soạn"** — nhập yêu cầu tự do ("Giải thích câu điều kiện loại 2 và 3, khi nào dùng cái nào") kèm gợi ý nhóm / CEFR tùy chọn. Có **kiểm tra trùng hai lớp**:
  - **Lớp 1 (trước khi gọi AI):** so khớp từ khóa cục bộ (bỏ dấu, tách bigram/trigram, chấm điểm theo tiêu đề/tóm tắt/thẻ/nhãn nhóm, ngưỡng ≥ 3) — nếu có ghi chú liên quan, hiện banner "Bạn đã có N ghi chú liên quan" với tối đa 3 thẻ.
  - **Lớp 2 (sau khi AI trả về):** AI tự đánh dấu `relatedNoteId` khi phát hiện trùng về nội dung mà so khớp chuỗi bỏ sót (đồng nghĩa, khác cách gọi: "second conditional" vs "câu điều kiện loại 2").
  - Mỗi lần cảnh báo trùng cho 3 lựa chọn: **Mở** ghi chú đó / **Bổ sung vào ghi chú này** (gọi AI kèm nội dung cũ, lưu đè lên đúng id đó — `starter` chuyển thành `ai`) / **Vẫn tạo mới** (tạo id mới).
  - Bản nháp AI mở ra trong màn hình soạn thảo (chung form với tự viết / sửa) — ở chế độ xem lại bản nháp, tiêu đề thanh trên đổi thành "Xem lại bản nháp"; không ghi gì lên Firestore cho tới khi bấm **Lưu**.
- **Bộ mẫu tiếng Anh (~12 ghi chú)** về ngữ pháp cơ bản (tổng quan 12 thì, hiện tại đơn/tiếp diễn, quá khứ đơn, hiện tại hoàn thành, các cách nói tương lai, câu điều kiện 0/1 và 2/3, mạo từ, so sánh hơn/nhất...) được seed một lần cho mỗi tài khoản khi mở Kiến thức lần đầu (lazy, theo từng ngôn ngữ, không ghi đè id đã có). Overflow menu có **"Khôi phục ghi chú mẫu"** — dựng lại mọi ghi chú mẫu có id đã bị xóa, không đụng tới ghi chú còn tồn tại (nên phần chỉnh sửa của người dùng an toàn).
- **Tìm kiếm + duyệt theo nhóm:** màn hình chính có một ô tìm kiếm cục bộ (khớp chuỗi con bỏ dấu trên tiêu đề + tóm tắt + giải thích + mẫu câu + lỗi + thẻ) và dải thẻ (tag chip) bấm để lọc — hợp tất cả thẻ của mọi ghi chú nên giới hạn hiển thị tối đa 8 thẻ (ưu tiên thẻ đang chọn không bị giấu), thẻ còn lại gộp vào nút "+N" mở modal/bottom-sheet chọn nhiều; có nút xoá nhanh toàn bộ thẻ đang chọn (cả ở dải chip lẫn trong modal). Khi không tìm/lọc thì hiện lưới các nhóm ngữ pháp, mở một nhóm để xem ghi chú bên trong (chia mục theo cấp độ CEFR). Ngôn ngữ bám theo Cài đặt. Không có full-text server, không cần Firestore index.
- Lưu ở Firestore `users/{uid}/knowledge_notes` + cờ seed `users/{uid}/knowledge_meta/seed` — **dùng chung shape với web**; app React (`apps/web/`) đã có đầy đủ giao diện Kiến thức (trang chính, nhóm, chi tiết, sửa, luồng "Nhờ AI soạn") ở mục "Kiến thức" trên sidebar.

### Tiến độ học tập (Progress Dashboard)

Tab riêng trên thanh điều hướng ("Tiến độ", giữa "Luyện tập" và "Cài đặt") — app Flutter giờ có 5 tab.

- Tổng số từ đã học
- Chuỗi ngày học (streak)
- Từ đến hạn ôn tập hôm nay
- Thống kê phân bố cấp độ CEFR

### Đồng bộ dữ liệu (Firebase) — cả 2 nền tảng
- **Bắt buộc đăng nhập Google** để dùng app (không có chế độ ẩn danh/dùng thử) — cả app Flutter lẫn web React đều đọc/ghi **thẳng Cloud Firestore**, không qua backend trung gian cho CRUD từ vựng/chủ đề/bài luyện/ghi chú
- **Không còn lớp cache cục bộ (offline-first) cho dữ liệu học tập** — khác kiến trúc ban đầu (Plan 2-4): `VocabRepositoryImpl` gọi Firestore trực tiếp trên mọi thao tác đọc/ghi, không có Hive ở đường đi runtime nữa; ứng dụng không tự quản lý cache, hành vi khi mất mạng phụ thuộc vào cache mặc định của Firestore SDK (chưa được kiểm chứng riêng cho app này)
- **Hive chỉ còn tồn tại như một bước di trú một lần** (`HiveMigrationService`) — dành cho tài khoản đã dùng app **trước khi** đăng nhập trở thành bắt buộc: khi tài khoản đó đăng nhập lần đầu sau nâng cấp, dữ liệu Hive cục bộ cũ (nếu còn) được đẩy lên Firestore đúng 1 lần rồi xoá box Hive; không chạy lại lần hai, và không đụng gì nếu Firestore của tài khoản đó đã có dữ liệu (tránh ghi đè bản mới hơn bằng bản Hive cũ hơn)
- Cấu hình AI (provider, model) + API key **đã mã hoá** đồng bộ lên `users/{uid}/settings/config` — **dùng chung với app web**. Key dạng plaintext không bao giờ ghi lên Firestore / không bao giờ log.

### AI đa nhà cung cấp (Multi-Provider AI)
Hỗ trợ 3 nhà cung cấp LLM, có thể chuyển đổi trong Cài đặt:

| Provider | Giao thức | Endpoint | Ghi chú |
|----------|-----------|----------|---------|
| **Gemini** | `google_generative_ai` SDK | N/A | Mặc định |
| **Groq** | OpenAI-compatible REST | `https://api.groq.com/openai/v1` | Free tier |
| **OpenRouter** | OpenAI-compatible REST | `https://openrouter.ai/api/v1` | Tổng hợp nhiều model |

- Mỗi provider nhớ riêng API key và model đã chọn
- Chuyển provider không mất cấu hình của provider cũ
- Model preset cho từng provider + nhập tên model tùy ý ("Khác...")
- Key lưu cục bộ (SharedPreferences) + đồng bộ lên Firestore ở dạng ciphertext (xem mục Đồng bộ đám mây); mọi lệnh gọi LLM đi qua Cloud Function `generateContent` (BYOK, key chỉ dùng in-memory phía server)

### Thông báo nhắc nhở
- Thông báo hàng ngày khi có từ đến hạn ôn
- Cài đặt giờ nhắc cố định

### Giao diện
- **Chủ đề Sáng / Tối / Hệ thống** — Cài đặt → Giao diện, lưu cục bộ (không đồng bộ)
- **Web trên điện thoại (≤ 820px)** — thanh tab dưới cùng (Tổng quan, Tra từ, Từ vựng, Ôn tập, Thêm), cỡ chữ tự co theo thang `--type-scale` (nhân với cài đặt Cỡ chữ), bố cục từng màn hình được tối ưu cho cảm ứng; desktop giữ nguyên thanh bên

---

## Ngăn xếp công nghệ

| Lớp | Công nghệ |
|-----|-----------|
| Framework (mobile) | Flutter 3.x (Dart ≥3.4) |
| Framework (web) | Next.js / React — [`apps/web/`](apps/web/), deploy Firebase App Hosting |
| State Management | [Riverpod](https://riverpod.dev/) + `riverpod_annotation` + `build_runner` |
| Routing | [go_router](https://pub.dev/packages/go_router) |
| Lưu trữ chính | Cloud Firestore — client đọc/ghi trực tiếp, cả 2 nền tảng, không có lớp cache cục bộ |
| Local Storage (chỉ di trú dữ liệu cũ) | [Hive](https://pub.dev/packages/hive) + `hive_flutter` (app mobile) — không còn dùng làm cache runtime, chỉ `HiveMigrationService` chạy 1 lần cho tài khoản dùng app trước khi bắt buộc đăng nhập |
| User Preferences | [shared_preferences](https://pub.dev/packages/shared_preferences) |
| Auth & Cloud | Firebase Auth + Cloud Firestore + Google Sign-In |
| AI — Gemini | [google_generative_ai](https://pub.dev/packages/google_generative_ai) |
| AI — Groq/OpenRouter | [http](https://pub.dev/packages/http) (OpenAI-compatible REST) |
| TTS | Piper (self-hosted, via Cloud Functions `getPronunciation`/`synthesizeSpeech`) + [audioplayers](https://pub.dev/packages/audioplayers) |
| Notifications | [flutter_local_notifications](https://pub.dev/packages/flutter_local_notifications) + timezone |
| Testing | flutter_test + [mocktail](https://pub.dev/packages/mocktail) + [mockito](https://pub.dev/packages/mockito) |

---

## Kiến trúc

Dự án theo Clean Architecture kết hợp feature-first folder structure:

```
lib/
├── core/
│   ├── di/                  # Riverpod providers tổng hợp (app_providers.dart)
│   ├── router/              # go_router cấu hình (app_router.dart)
│   ├── services/
│   │   ├── ai_client_factory.dart   # Factory đa provider — mọi client proxy qua Cloud Function generateContent
│   │   ├── hive_migration_service.dart  # Di trú Hive cũ → Firestore, chạy đúng 1 lần (không phải sync runtime)
│   │   ├── stats_service.dart       # Tính toán tiến độ học tập
│   │   └── notification_service.dart
│   ├── theme/               # Bloom design system (bloom_tokens + bloom/), ported from apps/web
│   ├── utils/               # InputDetector (word/phrase/sentence)
│   └── widgets/             # AppShell (adaptive navigation)
│
├── features/
│   ├── dictionary/
│   │   ├── data/sources/
│   │   │   ├── gemini_dictionary_source.dart   # AI lookup (dùng AiClientFactory)
│   │   │   └── free_dictionary_source.dart     # Free Dictionary API
│   │   ├── domain/
│   │   │   ├── entities/    # Language, AppContext, InputType, LookupResult
│   │   │   │               # AiProvider, ProviderConfig, UserSettingsState
│   │   │   ├── repositories/
│   │   │   └── use_cases/   # LookupUseCase
│   │   └── presentation/
│   │       ├── providers/   # LookupProvider, UserSettingsNotifier
│   │       ├── screens/     # LookupScreen
│   │       └── widgets/     # SearchBar, ContextSelector, WordResult, SentenceResult
│   │
│   ├── vocabulary/
│   │   ├── data/            # VocabRepositoryImpl (Firestore trực tiếp, không cache cục bộ)
│   │   ├── domain/
│   │   │   ├── entities/    # VocabRecord, Topic, CEFRLevel
│   │   │   └── use_cases/   # Save, Get, Update, Delete, GetTopics, AddTopic, DeleteTopic
│   │   └── presentation/
│   │       ├── providers/   # VocabBankProvider, TopicsProvider
│   │       └── screens/     # VocabBankScreen, VocabDetailScreen
│   │
│   ├── practice/
│   │   ├── data/sources/
│   │   │   └── exercise_generator_source.dart  # AI exercise gen (dùng AiClientFactory)
│   │   ├── domain/
│   │   │   ├── entities/    # Exercise (4 loại), ExerciseResult, LearningStats
│   │   │   └── use_cases/   # GenerateExercise, ComputeSM2, GetLearningStats
│   │   └── presentation/
│   │       ├── providers/   # PracticeSessionProvider, NotificationNotifier
│   │       └── screens/     # PracticeHub (tab), PracticeHome (SM-2), PracticeSession, SessionResult, Progress
│   │
│   ├── reading/
│   │   ├── data/sources/
│   │   │   ├── reading_passage_source.dart     # AI passage gen (dùng AiClientFactory)
│   │   │   ├── part5_source.dart                # AI Part 5 gen (TOEIC Incomplete Sentences)
│   │   │   ├── part6_source.dart                # AI Part 6 gen (TOEIC Text Completion)
│   │   │   └── part7_source.dart                # AI Part 7 gen + shape validation (TOEIC Reading Comprehension)
│   │   ├── domain/
│   │   │   ├── entities/    # ReadingPassage, BilingualSentence, EconomyVolume,
│   │   │   │               # Part5Question/Part5Set, Part6Question/Part6Passage/Part6Set,
│   │   │   │               # Part7Question/Part7PassageGroup/Part7Set
│   │   │   └── use_cases/   # GenerateReadingPassage, GeneratePart5Set, GeneratePart6Set, GeneratePart7Set
│   │   └── presentation/
│   │       ├── providers/   # ReadingPracticeNotifier, Part5PracticeNotifier, Part6PracticeNotifier,
│   │       │               # Part7PracticeNotifier
│   │       └── screens/     # ReadingHub (hub), ReadingHome/Session/Result (bilingual),
│   │                        # Part5Home/Session/Result, Part6Home/Session/Result,
│   │                        # Part7Home/Session/Result
│   │
│   ├── listening/
│   │   ├── data/sources/
│   │   │   ├── dictation_source.dart           # AI sentence gen (dùng AiClientFactory)
│   │   │   └── listening_passage_source.dart   # AI conversation/talk gen (dùng AiClientFactory)
│   │   ├── domain/
│   │   │   ├── entities/    # DictationItem, ListeningPassage, ListeningTurn, ListeningQuestion
│   │   │   └── use_cases/   # GenerateDictationItem, GenerateListeningPassage
│   │   └── presentation/
│   │       ├── providers/   # DictationPracticeNotifier, ListeningComprehensionNotifier
│   │       └── screens/     # ListeningHome (hub), DictationHome/Session/Result,
│   │                        # ComprehensionHome/Session/Result
│   │
│   ├── word_radar/
│   │   ├── data/sources/
│   │   │   └── word_radar_source.dart          # AI suggestions + translation (dùng AiClientFactory)
│   │   ├── domain/
│   │   │   ├── entities/    # WordRadarAiResult
│   │   │   └── use_cases/   # FindKnownHeadwords (local), GenerateWordSuggestions
│   │   └── presentation/
│   │       ├── providers/   # WordRadarNotifier
│   │       └── screens/     # WordRadarScreen
│   │
│   └── settings/
│       └── presentation/
│           ├── providers/   # AuthNotifier, SyncNotifier
│           └── screens/     # SettingsScreen
│
└── main.dart
```

### Luồng dữ liệu AI

```
UserSettingsNotifier (SharedPreferences)
  └─ activeProvider + activeConfig (apiKey, model)
       └─ AiClientFactory.buildClient(settings)
            ├─ AiProvider.gemini  → _GeminiClient (google_generative_ai SDK)
            ├─ AiProvider.groq    → _OpenAiClient (HTTP → api.groq.com)
            └─ AiProvider.openRouter → _OpenAiClient (HTTP → openrouter.ai)
                 └─ GenerativeModelClient interface
                      ├─ GeminiDictionarySource
                      ├─ ExerciseGeneratorSource
                      ├─ ReadingPassageSource
                      ├─ Part5Source
                      ├─ Part6Source
                      ├─ Part7Source
                      ├─ DictationSource
                      ├─ ListeningPassageSource
                      └─ WordRadarSource
```

### Luồng dữ liệu từ vựng

```
Flutter / React  ──── đọc/ghi trực tiếp ────→  Firestore
                                                (users/{uid}/vocab_records_{language})
```

Không có lớp cache cục bộ hay đồng bộ hai chiều — client nào cũng gọi thẳng Firestore, Security Rules (quản lý qua Firebase Console, không version-control trong repo) là lớp kiểm soát duy nhất. `HiveMigrationService` chỉ chạy đúng 1 lần, cho tài khoản còn dữ liệu Hive từ trước khi đăng nhập trở thành bắt buộc:

```
Hive cũ (nếu còn)  ── đẩy 1 lần khi đăng nhập lần đầu ──→  Firestore
                       (chỉ khi Firestore của tài khoản đó đang trống)
```

---

## Cài đặt

### Yêu cầu

- Flutter SDK ≥ 3.4.0, Dart SDK ≥ 3.4.0 (app mobile)
- Node.js (app web — xem [`apps/web/`](apps/web/))
- Firebase project trên gói Blaze (Auth + Firestore + Functions + App Hosting)

### 1. Clone và cài dependencies

```bash
git clone https://github.com/dmTung/lexi-core.git
cd lexi-core
flutter pub get
```

### 2. Cấu hình Firebase

```bash
# Cài FlutterFire CLI nếu chưa có
dart pub global activate flutterfire_cli

# Cấu hình — chọn Android, iOS
flutterfire configure
```

Lệnh này tạo `lib/firebase_options.dart` tự động.

**Firestore Security Rules** (dán vào Firebase Console → Firestore → Rules):

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

### 3. Bật Google Sign-In

1. Firebase Console → Authentication → Sign-in method → **Google** → bật lên
2. App mobile: đăng nhập hoạt động qua `google-services.json` / `GoogleService-Info.plist` (từ `flutterfire configure`)
3. App web React: thêm domain phục vụ web (URL App Hosting `*.hosted.app`, và `localhost` khi dev) vào Authentication → Settings → **Authorized domains**

> **Lưu ý (Android — Google Sign-In):** đăng nhập Google trên Android **bắt buộc** phải đăng ký SHA-1 fingerprint của keystore ký app vào Firebase Console → Project settings → app Android → **Add fingerprint**. Thiếu SHA-1 thì màn hình chọn tài khoản Google mở ra rồi đóng ngay lập tức (`ApiException: 10` / `DEVELOPER_ERROR`), không có lỗi hiển thị trong app. iOS không bị ảnh hưởng vì xác thực qua bundle ID + reversed-client-ID, không dùng SHA-1.
>
> - Lấy SHA-1: `cd android && ./gradlew signingReport` (hoặc `keytool -list -v -keystore ~/.android/debug.keystore -storepass android`).
> - Sau khi thêm, tải lại `google-services.json` (file mới sẽ có block `client_type: 1` với `certificate_hash`), thay vào `android/app/`, rồi `flutter clean && flutter run`. Chờ vài phút để Google propagate.
> - Cần thêm **cả** SHA-1 của debug keystore (máy dev), release/upload keystore, **và** SHA-1 của Play App Signing (Play Console → Release → Setup → App signing) — nếu không bản trên Play Store cũng lỗi đăng nhập.

### 4. Chạy ứng dụng

```bash
# App mobile
flutter run

# App web (React) — cấu hình env ở apps/web/.env.local, xem apps/web/
cd apps/web && npm install && npm run dev
```

---

## Cấu hình AI

Vào **Cài đặt → AI** trong ứng dụng:

1. Chọn **Provider**: Gemini / Groq / OpenRouter
2. Chọn **Model** từ danh sách preset hoặc nhập tên tùy ý
3. Nhập **API Key**

Ứng dụng nhớ model và key riêng cho từng provider — chuyển đổi qua lại không mất cấu hình. AI tự bật khi provider đang chọn đã có API key.

### Lấy API Key

| Provider | Đăng ký tại | Free tier |
|----------|------------|-----------|
| Gemini | [aistudio.google.com](https://aistudio.google.com/) | Có (rate limited) |
| Groq | [console.groq.com](https://console.groq.com/) | Có |
| OpenRouter | [openrouter.ai](https://openrouter.ai/) | Có (giới hạn model) |

### Model mặc định

| Provider | Model mặc định | Các lựa chọn khác |
|----------|---------------|------------------|
| Gemini | `gemini-2.5-flash` | `gemini-2.5-pro`, `gemini-2.0-flash`, `gemini-1.5-flash` |
| Groq | `llama-3.3-70b-versatile` | `llama-3.1-8b-instant`, `mixtral-8x7b-32768`, `gemma2-9b-it` |
| OpenRouter | `meta-llama/llama-3.3-70b-instruct` | `google/gemini-2.5-flash`, `anthropic/claude-haiku-4-5`, `mistralai/mixtral-8x7b-instruct` |

---

## Ngôn ngữ được hỗ trợ

| Ngôn ngữ | Tra từ (Free API) | Tra từ (AI) | TTS |
|----------|------------------|------------|-----|
| English | ✅ | ✅ | ✅ |
| 中文 (Chinese) | — | ✅ | — |
| 한국어 (Korean) | — | ✅ | — |
| 日本語 (Japanese) | — | ✅ | — |
| Tiếng Việt | — | ✅ | ✅ |

> Tiếng Anh dùng Free Dictionary API, không cần AI key. Các ngôn ngữ khác cần một API key AI.
> TTS (phát âm từ điển, Nghe chép, Nghe hiểu) chỉ hoạt động với English và Tiếng Việt — backend Piper tự host chưa có giọng cho Trung/Hàn/Nhật.

---

## Phát triển

### Codegen (Riverpod)

Sau khi sửa provider hoặc thêm `@riverpod` annotation:

```bash
dart run build_runner build --delete-conflicting-outputs
```

### Chạy tests

```bash
# Toàn bộ
flutter test

# Một file cụ thể
flutter test test/features/dictionary/presentation/providers/user_settings_notifier_test.dart

# Với verbose
flutter test --reporter expanded
```

App mobile: **~1010 tests** (`flutter test`), `flutter analyze` sạch. App web: **~1340 tests** (`npm test` trong `apps/web/`).

### Phân tích code

```bash
flutter analyze
```

### Build release (mobile)

```bash
# Android APK
flutter build apk --release

# Android App Bundle
flutter build appbundle --release

# iOS
flutter build ipa --release
```

> Flutter Web đã ngừng từ 2026-09-05 — bản web giờ là app React ở [`apps/web/`](apps/web/), deploy trên Firebase App Hosting (backend `lexicore-web`), phục vụ ở URL `*.hosted.app` (classic Hosting `lexi-core.web.app` đã `hosting:disable`). Bối cảnh: `docs/superpowers/specs/2026-08-11-react-web-redesign-design.md`.

### Deploy web (React / Firebase App Hosting)

Push lên nhánh đã kết nối → Firebase App Hosting tự build & deploy `apps/web/`. Cấu hình tại [firebase.json](firebase.json) block `apphosting` + `apps/web/apphosting.yaml`.

### Deploy Cloud Functions

```bash
firebase emulators:start          # test cục bộ trước
firebase deploy --only functions
```

---

## Bảo mật

- **Khoá API thô không bao giờ rời khỏi máy** — chỉ bản mã hoá Cloud KMS (ciphertext) của khoá mới được đồng bộ lên Firestore
- Các trường được đồng bộ lên Firestore (qua `AiSettingsSyncService`): `activeProvider`, `model` của từng provider, và `targetLanguage`. `targetCefrLevel` và các tuỳ chọn còn lại chỉ lưu cục bộ trong SharedPreferences, không đồng bộ
- Dữ liệu từ vựng (`vocab_records`, `topics`) đồng bộ có mã hóa Firestore
- Firebase Security Rules giới hạn đọc/ghi theo UID người dùng

---

## Cấu trúc Firestore

```
users/
  {uid}/
    vocab_records/
      {id}/
        headword: string
        inputType: string
        ipa: string
        meaning: string
        examples: string[]
        personalNotes: string
        topicIds: string[]
        targetLanguage: string
        cefrLevel: string
        activeContext: string
        createdAt: timestamp
        updatedAt: timestamp
        easinessFactor: number   # SM-2
        interval: number         # SM-2
        repetitions: number      # SM-2
        nextDueAt: timestamp     # SM-2
    topics/
      {id}/
        name: string
        createdAt: timestamp
    settings/
      user/
        targetLanguage: string
        targetCefrLevel: string | null
    reading_exercises/          # bài AI đã lưu — dùng chung với web
      {id}/
        type: string           # bilingual | part5 | part6 | part7
        passage: map            # JSON của ReadingPassage / Part5Set / Part6Set / Part7Set
        generationFilters: map  # {topicIds, maxCefr, wordCount} hoặc {topicIds, volumes}
        targetLanguage: string
        createdAt: string       # ISO-8601 UTC
        id: string
    listening_exercises/        # bài AI đã lưu — dùng chung với web
      {id}/
        type: string           # dictation | comprehension
        item: map               # JSON của DictationItem / ListeningPassage
        generationFilters: map  # {difficulty} hoặc {context, level}
        targetLanguage: string
        createdAt: string       # ISO-8601 UTC
        id: string
    knowledge_notes/           # ghi chú Kiến thức — dùng chung shape với web
      {id}/
        id, title, summary, explanation, patterns[], examples[{text,translation}],
        pitfalls[], groupId, tags[], cefrLevel, targetLanguage,
        source (ai|manual|starter), sourcePrompt, createdAt, updatedAt
    knowledge_meta/
      seed/
        english: bool          # cờ chặn seed bộ mẫu theo từng ngôn ngữ
    conversation_preps/        # Chuẩn bị tình huống (chỉ web)
      {id}/
        id, createdAt (ISO), situation, level (A2|B1|B2|C1), title, persona, goals[],
        dialogue[{speaker (you|partner), partnerRole?, en, vi}],
        patterns[{pattern, meaning, example, why[{part, reason}]}],
        vocab[{text, meaning, example}]
    learner_memory/            # Trí nhớ người học (chỉ web)
      mistakes                 # 1 document: items[{id, pattern, rule, example{said,better}, source (conversation|interview),
                               #   createdAt, lastSeenAt, sm2Repetitions, sm2EaseFactor, sm2Interval, nextReviewAt}] (tối đa 20), updatedAt
    conversation_memory/       # Trí nhớ theo chủ đề Hội thoại (chỉ web)
      {groupKey}/
        key, label, facts[{id, fact, asked[], updatedAt}] (tối đa 12), updatedAt
    prep_memory/
      coverage                 # Chuẩn bị: patterns[{text, lastSeenAt}] (≤60), words[{text, lastSeenAt}] (≤120), updatedAt
    prep_scene_memory/         # Diễn biến nhập vai theo từng bộ Chuẩn bị (thay cho conversation_memory/prep_*)
      {prepId}/
        key (prep_<prepId>), label, facts[{id, fact, asked[], updatedAt}] (≤12), updatedAt
```

---

## Roadmap

- [x] Nghe chép (listening dictation)
- [x] Nghe hiểu (TOEIC-style listening comprehension)
- [x] **Word Radar** — dán văn bản bất kỳ, tự động highlight từ đã học (Vocab Bank), gợi ý từ mới đáng học, và dịch nghĩa cả đoạn văn
- [x] **Lưu / dùng lại bài AI** — lưu bài đã tạo và bốc lại bài đã lưu khớp bộ lọc (cả 6 loại bài AI), dùng chung Firestore với web
- [x] **Đồng bộ IA app ↔ web** — tab "Tiến độ" riêng trên app; tùy chọn loại bài hiện ngay trong hub Luyện đọc/Luyện nghe; Word Radar lên sidebar web; bộ lọc Ngân hàng từ (tìm kiếm + Cần ôn + chủ đề + CEFR) giống nhau hai nền tảng
- [x] **AI exercise types trên web Ôn tập** — web giờ trộn Multiple Choice / Fill-in-blank / Translation vào phiên SM-2 giống app Flutter (trước đây chỉ Flashcard)
- [x] **App icon** — biểu tượng LexiCore (Bloom leaf mark) cho Android/iOS/web + favicon/PWA React web; sinh từ `scripts/gen-icons.mjs` + `flutter_launcher_icons`
- [x] **Kiểu bài Flashcard/Trộn AI ở SM-2** — tùy chọn mỗi phiên tại màn Ôn tập (mặc định Flashcard, không lưu); Trộn AI bốc ngẫu nhiên 1 tỉ lệ AI 20–80%/phiên thay vì cố định 70% — cả app Flutter và web
- [x] **Cutover web sang React** (2026-09-05) — Flutter Web ngừng hẳn: xoá thư mục `web/`, bỏ `hosting` block, `firebase hosting:disable`. App React trên App Hosting là bản web duy nhất, phục vụ ở URL `*.hosted.app`. App mobile Flutter không đổi.
- [x] **Kiến thức** — thư viện ghi chú ngữ pháp/cấu trúc câu theo ngôn ngữ, tự viết hoặc AI soạn, có bộ mẫu tiếng Anh (cả app Flutter lẫn app React web)
- [x] **Hội thoại tiếng Anh** (web) — trò chuyện chủ đề tự do hoặc nhập vai tình huống có mục tiêu với AI đóng vai đối phương, chấm điểm cuối buổi; gợi ý và báo cáo có giải thích "Tại sao?"
- [x] **Chuẩn bị tình huống** (web) — kịch bản mẫu + mẫu câu + từ mới từ một câu mô tả tình huống, nối sang nhập vai Hội thoại
- [x] **Trí nhớ người học** (web) — nhớ chủ đề đã nói + danh sách lỗi hay mắc ôn kiểu SM-2, dùng cho Hội thoại và Phỏng vấn; trang `/conversation/memory`

**Việc cần làm tiếp (kiểm tra sau khi deploy Chuẩn bị tình huống, 2026-11-04):**

- [x] **Rules Firestore** (đã xác nhận 2026-11-04: rule `users/{uid}/{document=**}` cho chủ tài khoản) — xác nhận rules đang deploy cho phép chủ tài khoản đọc/ghi `users/{uid}/conversation_preps/**` (rules không nằm trong repo). Thiếu rules thì bấm Tạo sẽ báo "Không lưu được bộ tài liệu", mở bộ đã lưu báo "Không tải được bộ tài liệu".
- [ ] **iPhone 11, đã đăng nhập** — mở một bộ tài liệu ở `/conversation/prep/[id]`: nút "Luyện nhập vai tình huống này" nằm sát ngay trên tab bar; dòng từ mới cuối cùng không bị che; thanh Kịch bản / Mẫu câu / Từ mới dính dưới tai thỏ khi cuộn; mở sheet "Thêm" thì sheet che được nút luyện nhập vai.
- [ ] **Chạy thật với AI key** — tạo một bộ tài liệu → nghe/Dịch vài câu → bấm chỗ tô sáng xem có nhảy tới đúng thẻ mẫu câu → lưu 2 từ (kiểm tra trong Ngân hàng từ vựng) → Luyện nhập vai (persona/mục tiêu điền sẵn) → hoàn thành buổi hội thoại.
- [ ] **Hội thoại "Tại sao?"** — vẫn chưa thử thủ công với AI key thật (xem `.superpowers/sdd/progress.md`, mục 2026-10-19).
- [ ] *(Tuỳ chọn)* Các góp ý nhỏ còn lại từ review của Chuẩn bị tình huống (không chặn dùng) ghi trong `.superpowers/sdd/progress.md`, mục "Conversation prep — SDD ledger": ví dụ chưa kiểm tra kịch bản có ít nhất một lượt "Bạn", chỗ tô sáng mẫu câu chưa xét ranh giới từ. (Đã xử lý sau đó: `prepId` cũ bị bỏ khi đổi tình huống — `d9a21e2`; thanh mục lục dính được trên desktop nhờ khung app cố định — `1a503e0`.)

**Việc cần làm tiếp (kiểm tra sau khi làm Trí nhớ người học, 2026-11-04; chỉ web, không cần deploy backend):**

- [ ] **Chạy thật với AI key** — làm hai buổi Hội thoại chủ đề Du lịch về cùng một địa điểm: buổi thứ hai phải hỏi khác buổi đầu; khi có mục tiêu là lỗi thì quá khứ, AI nên hỏi tự nhiên về một sự kiện đã xảy ra; kế hoạch Phỏng vấn có một câu hỏi bám theo mục tiêu; trang `/conversation/memory` hiện đúng các mục và xoá từng mục được.
- [ ] **Hội thoại không thành bài tập ngữ pháp** — trong một buổi dài, các câu hỏi không bị lặp lại kiểu luyện ngữ pháp (mục tiêu chỉ được gợi ở các lượt 2, 5, 8, 11).
- [ ] **iPhone, trang AI nhớ gì về bạn** — mở `/conversation/memory` với văn bản dài (mẫu lỗi, ví dụ, câu chia sẻ): không tràn ngang, nút xoá bấm được (>= 44px).

**Việc cần làm tiếp (tách bộ nhớ + Dùng trí nhớ, 2026-11-09):**

- [ ] **Chạy thật với AI key** — tạo hai bộ Chuẩn bị gần chủ đề: bộ thứ hai không lặp mẫu câu chính; một lỗi đang đến hạn thành một thẻ mẫu câu; nhập vai từ một bộ hai lần: lần hai đi tiếp cảnh cũ; sau đó phần Hội thoại trên trang "AI nhớ gì về bạn" không có chi tiết bịa từ nhập vai.
- [ ] **Tắt Dùng trí nhớ** — trên cả ba màn: AI không nhắc gì từ trí nhớ, nhưng sau khi chấm/tạo bộ trang "AI nhớ gì về bạn" vẫn cập nhật; lựa chọn được nhớ ở lần mở sau (cả trên máy khác).
- [ ] **iPhone** — công tắc Dùng trí nhớ và phần Chuẩn bị tình huống trên trang trí nhớ không tràn ngang, nút Xoá ≥ 44px.

**Việc cần làm tiếp (chọn trình độ thống nhất, 2026-11-09):**

- [ ] **Chạy thật Ôn tập "Tối đa B2"** — thấy từ B2/B1 xuất hiện nhiều hơn A1/A2 trong phiên.
- [ ] **Nghe hub ở desktop** — mở bộ chọn trình độ không còn cuộn ngang.
- [ ] **Desktop ~900–1000px**: hàng chip ngữ cảnh ở Nghe không làm trang cuộn ngang.

**Ý tưởng khác đã brainstorm (chưa xếp lịch):**

- [ ] **Serial Story** — AI viết truyện nhiều kỳ dùng từ vựng sắp đến hạn ôn, ra chương mới mỗi ngày
- [ ] Shadowing Practice — nói đè lên TTS, AI so sánh nhịp điệu/độ trễ
- [ ] Error Pattern Coach — AI phân tích lịch sử làm bài để tự sinh bài tập nhắm đúng lỗi hay lặp lại

**Việc nhỏ hơn:**

- [ ] Hỗ trợ thêm ngôn ngữ (French, Spanish, German)
- [ ] Export/Import từ vựng (CSV, Anki)
- [ ] Widget màn hình chính hiển thị từ ngẫu nhiên
- [ ] Tìm kiếm full-text trong ngân hàng từ
- [ ] Thống kê học tập nâng cao (heatmap, phân tích lỗi)

---

## License

Dự án cá nhân — không có license công khai.
