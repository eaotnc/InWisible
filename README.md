# วัวนุ้ย (Nui AI)

เกมฝึกคำศัพท์ภาษาจีนสำหรับเด็กวัย 6–8 ขวบ เด็กพูดคำเป้าหมายสั้น ๆ ให้
“วัวนุ้ย” ฟัง ระบบตัดสินคำตอบด้วยกติกาที่แน่นอน แล้วนุ้ยตอบสนองด้วยประโยคไทย
และไฟล์เสียงที่ทีมงานตรวจแล้ว

## ลูปการเล่น

1. แอปแสดงคำเป้าหมายและเปิดเสียงตัวอย่างภาษาจีนที่เตรียมไว้
2. เด็กกดไมโครโฟนและพูดเป็นเวลาไม่เกิน 5 วินาที
3. Mandarin ASR ถอดเสียงคำตอบ
4. `app/lib/match.ts` เปรียบเทียบข้อความกับตัวอักษร พินอิน และวรรณยุกต์ของคำเป้าหมาย
5. โค้ดเกมให้ผล `correct`, `close`, `miss` หรือ `silent`
6. ถ้าพูดถูก วัวจะเปลี่ยนเป็นอารมณ์ดีและเล่นไฟล์ `correct-*` จากคลังเสียงไทยทันที

ผลการตัดสินและสถานะเกมไม่ถูกสร้างโดยโมเดลภาษา จึงทดสอบซ้ำได้และไม่เปลี่ยนไป
ตามคำตอบของโมเดล

## เสียงและการรู้จำคำพูด

| งาน | วิธีหลัก | ทางสำรอง |
| --- | --- | --- |
| ปฏิกิริยาภาษาไทยของนุ้ย | ไฟล์ที่ตรวจแล้วใน `public/audio/th/` | `speechSynthesis` ของเบราว์เซอร์ |
| ฟังเด็กพูดภาษาจีน | iApp Chinese ASR | Browser ASR ภาษา `zh-CN` หรือโหมดฝึกพูด |
| เสียงต้นแบบภาษาจีน | ไฟล์ใน `public/audio/zh/` | — |

ไม่มี runtime TTS หรือ realtime speech-to-speech ในลูปเกม TTS ใช้เฉพาะตอนสร้าง
คลังเสียงล่วงหน้าด้วย `npm run gen:audio` เท่านั้น จากนั้นต้องฟัง ตรวจ และ commit
ไฟล์ที่ผ่านการอนุมัติก่อนนำไปใช้กับเด็ก

## เริ่มใช้งาน

```bash
npm ci
npm run dev
```

เปิด [http://localhost:3000](http://localhost:3000) แล้วอนุญาตให้ใช้ไมโครโฟน
ไฟล์เสียงที่จำเป็นถูก commit ไว้แล้ว จึงไม่ต้องเรียก TTS ตอนเล่นเกม

เปิดโหมดตรวจคะแนนด้วย `?debug=1` และล็อกคำแรกด้วย `?word=<id>` เช่น
[http://localhost:3000/?word=mao&debug=1](http://localhost:3000/?word=mao&debug=1)
แผง debug จะแสดงคำเป้าหมาย ข้อความที่ ASR ได้ พินอินที่ normalize แล้ว ชั้น ASR
คะแนนเต็ม 100 เหตุผล และผล `correct`, `close`, `miss` หรือ `silent` ล่าสุด

### Server ASR

```bash
export IAPP_API_KEY=...
export IAPP_CHILD_AUDIO_PROCESSING_APPROVED=true
```

Server ASR เปิดเมื่อมีทั้งสองตัวแปรเท่านั้น ถ้ายังไม่เปิด approval flag แอปจะใช้
Browser ASR หรือโหมดฝึกพูด และไม่ส่งเสียงเด็กไปยังผู้ให้บริการภายนอก

ห้ามเปิด approval flag จนกว่าจะตรวจสัญญาผู้ให้บริการ การเก็บรักษาและลบข้อมูล
ขั้นตอนขอความยินยอมจากผู้ปกครอง และกฎหมายคุ้มครองข้อมูลเด็กที่เกี่ยวข้องแล้ว

### สร้างคลังเสียงใหม่

```bash
export IAPP_API_KEY=...
npm run spike
npm run gen:audio
npm run gen:audio -- --missing-only # สร้างต่อเฉพาะไฟล์ที่ยังขาด
```

`npm run spike` ตรวจ iApp Mandarin ASR และ Kaitom TTS integration ส่วน
`npm run gen:audio` ใช้ Kaitom TTS สร้างไฟล์เสียงไทยแบบ build-time ถ้าไม่มี key
สคริปต์จะใช้ Edge TTS เป็นเสียงชั่วคราวสำหรับการพัฒนา ไม่ว่าใช้ผู้ให้บริการใด
ไฟล์ใหม่ต้องผ่านการฟังตรวจโดยผู้รับผิดชอบก่อน merge หรือนำไปใช้กับเด็กเสมอ

## การตัดสินคำตอบ

`app/lib/match.ts` ผ่อนปรนโดยตั้งใจสำหรับเด็กไทยที่กำลังเริ่มเรียน:

- **100 / correct** — ตัวอักษรหรือการออกเสียงตรงกัน
- **80 / close** — พยางค์ตรง แต่วรรณยุกต์ต่างหรือไม่มีวรรณยุกต์
- **60 / close** — พยัญชนะต้นตรงและเสียงสระใกล้เคียง
- **0 / miss** — คนละคำ
- **0 / silent** — ไม่มีคำตอบที่รู้จำได้

พยัญชนะต้นต้องตรงเสมอ เพื่อไม่ให้คำที่ไม่เกี่ยวกันถูกจัดว่าใกล้เคียง ปรับความ
เข้มงวดของสระได้ที่ `CLOSE_RIME_DISTANCE`

## คำสั่ง

| คำสั่ง | หน้าที่ |
| --- | --- |
| `npm run dev` | เปิด dev server ที่พอร์ต 3000 |
| `npm run build` | สร้าง production build |
| `npm test` | รัน unit และ API route tests |
| `npm run lint` | รัน ESLint |
| `npm run typecheck` | รัน `tsc --noEmit` |
| `npm run gen:audio` | สร้างคลังเสียง static ใน `public/audio/` (`-- --missing-only` เพื่อสร้างต่อ) |
| `npm run spike` | ตรวจ iApp ASR และ build-time TTS ด้วย key จริง |

## โครงสร้างที่เกี่ยวข้อง

```text
app/
  page.tsx                  state machine ของเกมและหน้าต่างรับเสียง 5 วินาที
  components/NuiCow.tsx     วัว SVG และอารมณ์ตอบสนอง
  lib/audioEngine.ts        อัดเสียง เล่นไฟล์ static และ browser fallback
  lib/audio-upload.ts       ตรวจ PCM16 mono 16 kHz WAV และจำกัด 5 วินาที
  lib/voice-provider.ts     iApp ASR runtime และ Kaitom TTS build-time
  lib/match.ts              ตัดสินคำตอบแบบ deterministic
  lib/curriculum.ts         ชุดคำศัพท์ปิด 200 คำใน 10 หมวด
  lib/nuiLines.ts           คลังประโยคไทยที่ตรวจและ render ล่วงหน้า
  api/listen/route.ts       รับคำตอบและเรียก Mandarin ASR
  api/chat/route.ts         เลือกปฏิกิริยาจากคลังตามผล correct/close/miss/silent
scripts/
  generate-audio.ts         สร้างไฟล์ static ด้วย TTS นอก runtime
  spike.ts                  ตรวจ integration ของ iApp
```
