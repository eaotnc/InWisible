# พี่ทุยตุ้ย

เกมฝึกคำศัพท์ภาษาจีนสำหรับเด็กวัย 6–8 ขวบ เด็กช่วยสอนคำศัพท์จีนให้พี่ทุยตุ้ย
ผ่านไมโครโฟน พูดถูกแล้วทุยเต้น พร้อมรับคะแนนเต็ม 100 ต่อคำ

พี่ทุยตุ้ยไม่ใช่ครู แต่เป็นพี่ที่ขี้ลืม เด็กจึงเป็นคนสอน ไม่ใช่คนถูกสอน

## ลูปการเล่น

1. พี่ทุยตุ้ยถามคำศัพท์เป็นภาษาไทย
2. เด็กเปิดเสียงเพื่อนจีนเพื่อฟังตัวอย่างได้
3. เด็กกดไมโครโฟนและพูดคำตอบภายใน 5 วินาที
4. Mandarin ASR ถอดเสียงคำตอบ
5. `app/lib/match.ts` เปรียบเทียบตัวอักษร พินอิน และวรรณยุกต์
6. โค้ดเกมให้คะแนนและเลือกผล `correct`, `close`, `miss` หรือ `silent`
7. คำตอบที่ถูกต้องทำให้โมเดลสามมิติเต้นทันที

ผลการตัดสิน สถานะเกม และประโยคตอบกลับมาจากโค้ดและคลังข้อความแบบปิด
ไม่ใช้โมเดลภาษาใน runtime จึงทดสอบซ้ำได้และไม่เปลี่ยนตามคำตอบของโมเดล

## ตัวละคร

ตัวละครหลักคือ `public/models/thui.glb` และใช้ SVG สองมิติระหว่างโหลดหรือเมื่อ
WebGL ใช้งานไม่ได้ โมเดลไม่มีขากรรไกรหรือ morph target จึงสื่อการพูดด้วยการพยัก
ตามระดับเสียงและลูกโป่งคำพูดแทน ท่าสนทนาขยับแบบ procedural ส่วนท่าเต้นใช้เมื่อ
ตอบถูกและเมื่อจบรอบ

ระบบเคารพ `prefers-reduced-motion` และยังมีเนื้อหาที่อ่านได้โดยไม่ต้องพึ่ง animation

## เสียงและการรู้จำคำพูด

| งาน | วิธีหลัก | ทางสำรอง |
| --- | --- | --- |
| ปฏิกิริยาภาษาไทย | ไฟล์ static ใน `public/audio/th/` | `speechSynthesis` เสียงผู้ชาย |
| ฟังเด็กพูดภาษาจีน | iApp Chinese ASR | Browser ASR ภาษา `zh-CN` หรือโหมดฝึกพูด |
| เสียงต้นแบบภาษาจีน | ไฟล์ static ใน `public/audio/zh/` | — |
| ตัวละคร | โมเดล 3 มิติ | SVG สองมิติ |

ไม่มี runtime TTS หรือ realtime speech-to-speech ในลูปเกม TTS ใช้เฉพาะตอนสร้าง
คลังเสียงล่วงหน้าด้วย `npm run gen:audio` จากนั้นต้องฟังตรวจและ commit เฉพาะไฟล์
ที่ผ่านการอนุมัติก่อนนำไปใช้กับเด็ก

## เริ่มใช้งาน

```bash
npm ci
npm run dev
```

เปิด [http://localhost:3000](http://localhost:3000) แล้วอนุญาตให้ใช้ไมโครโฟน
ไฟล์เสียงและโมเดลถูก commit ไว้แล้ว ไม่ต้อง build เพิ่ม

หน้า [http://localhost:3000/speech](http://localhost:3000/speech) ใช้ตรวจ Speech
Recognition และ Text-to-Speech ของเบราว์เซอร์โดยตรง

เปิดโหมดตรวจคะแนนด้วย `?debug=1` และล็อกคำแรกด้วย `?word=<id>` เช่น
[http://localhost:3000/?word=mao&debug=1](http://localhost:3000/?word=mao&debug=1)
แผง debug แสดงคำเป้าหมาย ข้อความจาก ASR พินอินที่ normalize แล้ว ชั้น ASR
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

### สร้างคลังเสียง

```bash
export IAPP_API_KEY=...
npm run spike
npm run gen:audio
npm run gen:audio -- --missing-only
npm run gen:audio -- --limit 15
```

เมื่อมี key สคริปต์ใช้ Kaitom TTS สำหรับเสียงไทย ถ้าไม่มีจะใช้ Edge TTS เสียงผู้ชาย
เป็นตัวแทนสำหรับการพัฒนา ตัวเลือก `--limit 15` สร้างเฉพาะ 15 คำแรกพร้อมเสียง
ทักทายและปฏิกิริยาร่วม ไม่ว่าใช้ผู้ให้บริการใด ไฟล์ใหม่ต้องผ่านการฟังตรวจโดย
ผู้รับผิดชอบก่อน merge หรือนำไปใช้กับเด็ก

## การตัดสินคำตอบ

ชุดคำศัพท์ปิดมี 200 คำและให้คะแนนต่อคำดังนี้:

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
| `npm run build:model` | รวมและบีบโมเดลเป็น `public/models/thui.glb` |
| `npm run spike` | ตรวจ iApp ASR และ build-time TTS ด้วย key จริง |

## โครงสร้างที่เกี่ยวข้อง

```text
app/
  page.tsx                    state machine เกม รอบละ 5 คำ คะแนน และ debug
  components/ThuiCow3D.tsx    โมเดลสามมิติและท่าเต้นตอบถูก
  components/ThuiCow2D.tsx    SVG สำรองระหว่างโหลดหรือไม่มี WebGL
  components/SpeechBalloon.tsx ลูกโป่งคำพูดที่ตอบสนองตามระดับเสียง
  lib/audioEngine.ts          อัดเสียง เล่นไฟล์ static และ browser fallback
  lib/audio-upload.ts         ตรวจ PCM16 mono 16 kHz WAV และจำกัด 5 วินาที
  lib/voice-provider.ts       iApp ASR runtime และ Kaitom TTS build-time
  lib/match.ts                ตัดสินคำตอบแบบ deterministic เต็ม 100 คะแนน
  lib/curriculum.ts           ชุดคำศัพท์ปิด 200 คำใน 10 หมวด
  lib/thuiLines.ts            คลังประโยคไทยที่ render ล่วงหน้า
  api/listen/route.ts         รับคำตอบและเรียก Mandarin ASR
  api/chat/route.ts           เลือกปฏิกิริยาจากคลังตามผลคะแนน
scripts/
  generate-audio.ts           สร้างไฟล์ static ด้วย TTS นอก runtime
  build-model.ts              รวมและบีบโมเดล GLB
  spike.ts                    ตรวจ integration ของ iApp
```
