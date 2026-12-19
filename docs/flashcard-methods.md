# Phương pháp học từ vựng bằng flashcard trong LexiGenius

Tài liệu này tóm tắt các phương pháp học bằng flashcard đã được nghiên cứu kiểm chứng,
và cách LexiGenius áp dụng từng phương pháp.

## Tổng quan

| Phương pháp | Ý tưởng chính | Trong LexiGenius |
|---|---|---|
| Lặp lại ngắt quãng (spaced repetition) | Ôn đúng lúc sắp quên | FSRS, có từ trước |
| Hệ thống Leitner | Thẻ nhớ tốt lên "hộp" ôn thưa hơn | Được thay bằng FSRS (chính xác hơn) |
| Gợi nhớ chủ động (active recall / testing effect) | Tự lấy thông tin ra khỏi trí nhớ, không chỉ đọc lại | Mặt trước chỉ có gợi ý, phải tự nhớ rồi mới lật |
| Hiệu ứng tạo sinh (generation effect) | Tự gõ ra câu trả lời nhớ lâu hơn chỉ nhận ra | **Mới:** thẻ Viết, Điền chỗ trống, Nghe, có ô gõ đáp án |
| Thẻ hai chiều (nhận biết và sử dụng) | Hiểu từ (EN → nghĩa) khác với nói/viết được từ (nghĩa → EN) | **Mới:** thẻ Nhận biết và thẻ Viết, lịch ôn riêng cho từng chiều |
| Điền chỗ trống (cloze deletion) | Học từ trong ngữ cảnh câu thật | **Mới:** thẻ Điền chỗ trống từ câu ví dụ |
| Học qua âm thanh | Nhận ra từ qua tai, gắn âm với chữ | **Mới:** thẻ Nghe (Web Speech API) |
| Chôn thẻ anh em (sibling burying) | Không ôn hai chiều của cùng một từ trong một ngày, vì chiều này "nhắc bài" chiều kia | **Mới:** thẻ cùng từ được dời sang ngày sau |
| Mẹo nhớ (keyword method, elaboration) | Gắn từ mới với hình ảnh hoặc từ quen thuộc | **Mới:** trường "Mẹo nhớ", AI gợi ý mẹo nhớ bằng tiếng Việt |
| Phát hiện thẻ khó (leech) | Thẻ quên đi quên lại tốn thời gian mà không hiệu quả; cần học lại theo cách khác | **Mới:** đếm số lần quên, đánh dấu thẻ khó, có danh sách ở trang Tiến độ |
| Nguyên tắc thông tin tối thiểu | Mỗi thẻ chỉ hỏi một điều | Mỗi kiểu thẻ hỏi đúng một kỹ năng |
| Học xen kẽ (interleaving) | Trộn nhiều chủ đề tốt hơn học dồn từng chủ đề | Thẻ đến hạn từ mọi danh sách được trộn theo hạn ôn |

## Chi tiết từng phương pháp

### 1. Lặp lại ngắt quãng và hệ thống Leitner

Đường cong lãng quên của Ebbinghaus cho thấy trí nhớ giảm nhanh sau khi học, và mỗi lần ôn
đúng lúc sẽ làm nó giảm chậm hơn. Hệ thống Leitner (1972) dùng các hộp giấy: trả lời đúng thì
thẻ lên hộp sau, ôn thưa hơn; sai thì về hộp đầu.

LexiGenius dùng FSRS (Free Spaced Repetition Scheduler). Đây là thuật toán hiện đại, dự đoán xác
suất nhớ của từng thẻ, và đặt lịch để tỉ lệ nhớ đạt khoảng 90%. FSRS làm tốt hơn cả Leitner lẫn
SM-2, nên không cần thêm chế độ Leitner riêng.

### 2. Gợi nhớ chủ động và hiệu ứng tạo sinh

Nghiên cứu của Karpicke và Roediger (2008) cho thấy tự kiểm tra giúp nhớ lâu hơn hẳn so với đọc
lại. Tự tạo ra câu trả lời (gõ, viết, nói) còn hiệu quả hơn chỉ nhận ra đáp án đúng.

**Áp dụng:** với thẻ Viết, Điền chỗ trống và Nghe, người học gõ từ tiếng Anh trước khi xem đáp án.
- Nếu gõ sai, nút **Again** được gợi ý sẵn.
- Nếu gõ đúng, nút **Good** được gợi ý sẵn.
- Người học vẫn tự chọn mức đánh giá cuối cùng, vì chỉ họ biết mình nhớ dễ hay khó.

### 3. Thẻ hai chiều: nhận biết và sử dụng

Biết nghĩa khi đọc thấy một từ (từ vựng thụ động) dễ hơn nhiều so với tự nghĩ ra từ đó khi cần
nói hoặc viết (từ vựng chủ động). Hai kỹ năng này cần được ôn riêng.

**Áp dụng:** mỗi từ có thể có tối đa 4 thẻ, mỗi thẻ có lịch FSRS riêng:

| Kiểu thẻ | Mặt trước | Người học phải |
|---|---|---|
| Nhận biết (`recognition`) | Từ tiếng Anh | Nhớ nghĩa |
| Viết (`production`) | Nghĩa tiếng Việt hoặc định nghĩa | Gõ từ tiếng Anh |
| Điền chỗ trống (`cloze`) | Câu ví dụ, từ cần học bị che | Gõ từ còn thiếu |
| Nghe (`listening`) | Phát âm của từ | Gõ từ nghe được |

- Bật hoặc tắt từng kiểu thẻ trong **Cài đặt**. Mặc định bật Nhận biết và Viết.
- Thẻ Điền chỗ trống chỉ được tạo khi câu ví dụ có chứa từ cần học.
- Thẻ Viết chỉ được tạo khi từ có nghĩa hoặc định nghĩa.

### 4. Chôn thẻ anh em

Nếu vừa ôn chiều EN → VI của một từ, thì vài phút sau chiều VI → EN gần như được "nhắc bài".
Lần ôn đó không còn kiểm tra trí nhớ thật nữa. Anki xử lý việc này bằng cách dời thẻ anh em sang
hôm sau.

**Áp dụng:**
- Khi đã ôn một thẻ của một từ trong ngày (theo múi giờ của người học), các thẻ khác của từ đó
  được dời sang ngày hôm sau.
- Mỗi lượt tải chỉ đưa ra một thẻ cho mỗi từ.
- Với từ mới, thẻ Nhận biết luôn đến trước: học nghĩa trước, rồi mới tập dùng từ.

### 5. Mẹo nhớ (keyword method)

Phương pháp từ khóa của Atkinson (1975) gắn từ mới với một từ quen có âm gần giống, rồi tạo
một hình ảnh nối hai từ với nhau. Ví dụ: *"ambulance"* (xe cứu thương) nghe giống *"am bu lăng"*:
hình dung chiếc xe cứu thương chở đầy bu lông.

**Áp dụng:**
- Mỗi từ có trường **Mẹo nhớ**, hiện ở mặt sau thẻ.
- Khi tạo nội dung bằng AI, mô hình gợi ý thêm một mẹo nhớ ngắn bằng tiếng Việt.
- Người học có thể sửa mẹo nhớ. Mẹo tự nghĩ ra thường nhớ lâu hơn mẹo có sẵn.

### 6. Phát hiện thẻ khó (leech)

Theo hướng dẫn của Anki và SuperMemo, một thẻ đã quên nhiều lần thường là thẻ "khó vào đầu".
Ôn tiếp theo cùng một cách gần như không giúp được gì. Nên sửa lại thẻ: thêm mẹo nhớ, thêm ví
dụ, hoặc tách nhỏ thẻ.

**Áp dụng:**
- Mỗi thẻ đếm số lần quên (`lapses`), tức số lần chọn Again khi thẻ đã ở giai đoạn ôn.
- Từ 8 lần quên trở lên, thẻ bị đánh dấu là thẻ khó (giống ngưỡng mặc định của Anki).
- Mặt sau thẻ khó hiện lời nhắc thêm mẹo nhớ.
- Trang Tiến độ có danh sách các thẻ khó.

### 7. Nguyên tắc thông tin tối thiểu và học xen kẽ

Trong "20 quy tắc soạn kiến thức" của Wozniak (SuperMemo), quy tắc quan trọng nhất là mỗi thẻ
chỉ hỏi một điều. Vì vậy mỗi kiểu thẻ ở trên chỉ kiểm tra một kỹ năng, thay vì một thẻ hỏi mọi
thứ về một từ.

Kornell và Bjork (2008) cho thấy học xen kẽ nhiều loại nội dung giúp phân biệt và nhớ tốt hơn
học dồn từng loại. Thẻ đến hạn từ mọi danh sách vốn đã được trộn theo hạn ôn.

## Tài liệu tham khảo

- Ebbinghaus, H. (1885). *Über das Gedächtnis*.
- Leitner, S. (1972). *So lernt man lernen*.
- Atkinson, R. C. (1975). Mnemotechnics in second-language learning. *American Psychologist*.
- Karpicke, J. D., & Roediger, H. L. (2008). The critical importance of retrieval for learning. *Science*.
- Kornell, N., & Bjork, R. A. (2008). Learning concepts and categories: Is spacing the "enemy of induction"? *Psychological Science*.
- Wozniak, P. (1999). *Effective learning: Twenty rules of formulating knowledge*. SuperMemo.
- Hướng dẫn sử dụng Anki: các mục về thẻ khó (leeches) và chôn thẻ anh em (burying siblings).
- Open Spaced Repetition: thuật toán FSRS.
