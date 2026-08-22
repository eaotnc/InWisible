# พี่ทุยตุ้ย

เกมฝึกคำศัพท์ภาษาจีนสำหรับเด็กวัย 6–8 ขวบ พี่ทุยตุ้ยเป็นวัวพี่ชายขี้ลืม
ที่ให้เด็กช่วยสอนคำศัพท์จีน เด็กฟังคำเป้าหมาย พูดตอบภายใน 5 วินาที และรับคะแนน
จากกติกาที่แน่นอน

## ลูปการเล่น

1. พี่ทุยตุ้ยถามคำศัพท์เป็นภาษาไทย
2. เด็กเปิดเสียงเพื่อนจีนเพื่อฟังตัวอย่างได้
3. เด็กกดไมโครโฟนและพูดคำตอบภาษาจีน
4. Mandarin ASR ถอดเสียงคำตอบ
5. `app/lib/match.ts` เปรียบเทียบตัวอักษร พินอิน และวรรณยุกต์
6. โค้ดเกมให้คะแนนเต็ม 100 และเลือกปฏิกิริยา `correct`, `close`, `miss` หรือ `silent`

ผลการตัดสินและสถานะเกมไม่ถูกสร้างโดยโมเดลภาษา จึงทดสอบซ้ำได้และไม่เปลี่ยน
ตามคำตอบของโมเดล

## เสียงและการรู้จำคำพูด

| งาน | วิธีหลัก | ทางสำรอง |
| --- | --- | --- |
| ปฏิกิริยาภาษาไทยของพี่ทุยตุ้ย | ไฟล์ static ใน `public/audio/th/` | `speechSynthesis` เสียงผู้ชาย |
| ฟังเด็กพูดภาษาจีน | iApp Chinese ASR | Browser ASR ภาษา `zh-CN` หรือโหมดฝึกพูด |
| เสียงต้นแบบภาษาจีน | ไฟล์ static ใน `public/audio/zh/` | — |

ไม่มี runtime TTS, realtime speech-to-speech หรือข้อความจากโมเดลภาษาในลูปเกม
TTS ใช้เฉพาะตอนสร้างคลังเสียงล่วงหน้าด้วย `npm run gen:audio` จากนั้นต้องฟังตรวจ
และ commit เฉพาะไฟล์ที่ผ่านการอนุมัติก่อนนำไปใช้กับเด็ก

## เริ่มใช้งาน

```bash
npm ci
npm run dev
```

เปิด [http://localhost:3000](http://localhost:3000) แล้วอนุญาตให้ใช้ไมโครโฟน
ไฟล์เสียงถูก commit ไว้แล้ว จึงไม่ต้องเรียก TTS ตอนเล่นเกม

เปิดโหมดตรวจคะแนนด้วย `?debug=1` และล็อกคำแรกด้วย `?word=<id>` เช่น
[http://localhost:3000/?word=mao&debug=1](http://localhost:3000/?word=mao&debug=1)
แผง debug จะแสดงคำเป้าหมาย ข้อความที่ ASR ได้ พินอินที่ normalize แล้ว ชั้น ASR
คะแนนเต็ม 100 เหตุผล และผลล่าสุด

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
npm run gen:audio -- --missing-only
npm run gen:audio -- --limit 15
```

`npm run gen:audio` ใช้ Kaitom TTS สำหรับเสียงไทยเมื่อมี key และใช้ Edge TTS
เสียงผู้ชายเป็นตัวแทนสำหรับการพัฒนาเมื่อไม่มี key ตัวเลือก `--limit 15` สร้างเฉพาะ
15 คำแรกพร้อมเสียงทักทายและปฏิกิริยาร่วม ทำให้ทดลองรอบสั้นได้เร็วขึ้น

ไม่ว่าใช้ผู้ให้บริการใด ไฟล์ใหม่ต้องผ่านการฟังตรวจโดยผู้รับผิดชอบก่อน merge หรือ
นำไปใช้กับเด็กเสมอ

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
| `npm run gen:audio` | สร้างคลังเสียง static ใน `public/audio/` |
| `npm run spike` | ตรวจ iApp ASR และ build-time TTS ด้วย key จริง |

## โครงสร้างที่เกี่ยวข้อง

```text
app/
  page.tsx                  state machine เกม รอบละ 5 คำ และคะแนนรวม
  components/NuiCow.tsx     วัว SVG และอารมณ์ตอบสนอง
  lib/audioEngine.ts        อัดเสียง เล่นไฟล์ static และ browser fallback
  lib/audio-upload.ts       ตรวจ PCM16 mono 16 kHz WAV และจำกัด 5 วินาที
  lib/voice-provider.ts     iApp ASR runtime และ Kaitom TTS build-time
  lib/match.ts              ตัดสินคำตอบแบบ deterministic เต็ม 100 คะแนน
  lib/curriculum.ts         ชุดคำศัพท์ปิด 200 คำใน 10 หมวด
  lib/nuiLines.ts           คลังประโยคไทยที่ render ล่วงหน้า
  api/listen/route.ts       รับคำตอบและเรียก Mandarin ASR
  api/chat/route.ts         เลือกปฏิกิริยาจากคลังตามผลคะแนน
scripts/
  generate-audio.ts         สร้างไฟล์ static ด้วย TTS นอก runtime
  spike.ts                  ตรวจ integration ของ iApp
```
