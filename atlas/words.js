// The atlas's own words. Place, country and language names come from the data and the browser.
const W = (ask, find, local, reader, here, reading, there, elsewhere, back, languages, names, spellings, none, about) => ({ ask, find, local, reader, here, reading, there, elsewhere, back, languages, names, spellings, none, about });
export const WORDS = {
  en: W('What do people call the place where they live? What does everyone else call it?', 'Find a place, in any language', 'As they say it', 'As you say it', 'Where I am', 'Reading in', 'What people there call it', 'What everyone else calls it', 'Back to the globe', 'Languages', 'Names', 'Spellings', 'No place by that name yet', 'About'),
  es: W('¿Cómo llama la gente al lugar donde vive? ¿Y cómo lo llaman los demás?', 'Busca un lugar, en cualquier idioma', 'Como lo dicen allí', 'Como lo dices tú', 'Dónde estoy', 'Leer en', 'Cómo lo llaman allí', 'Cómo lo llaman los demás', 'Volver al globo', 'Idiomas', 'Nombres', 'Grafías', 'Aún no hay ningún lugar con ese nombre', 'Acerca de'),
  fr: W('Comment les gens appellent-ils l’endroit où ils vivent ? Et les autres, comment l’appellent-ils ?', 'Chercher un lieu, dans n’importe quelle langue', 'Comme on dit là-bas', 'Comme vous dites', 'Où je suis', 'Lire en', 'Comment on l’appelle là-bas', 'Comment on l’appelle ailleurs', 'Revenir au globe', 'Langues', 'Noms', 'Graphies', 'Aucun lieu de ce nom pour l’instant', 'À propos'),
  de: W('Wie nennen die Menschen den Ort, an dem sie leben? Und wie nennen ihn alle anderen?', 'Einen Ort suchen, in jeder Sprache', 'Wie man dort sagt', 'Wie du sagst', 'Wo ich bin', 'Lesen auf', 'Wie man ihn dort nennt', 'Wie ihn alle anderen nennen', 'Zurück zum Globus', 'Sprachen', 'Namen', 'Schreibweisen', 'Noch kein Ort mit diesem Namen', 'Über Exonym'),
  pt: W('Como as pessoas chamam o lugar onde vivem? E como os outros o chamam?', 'Procure um lugar, em qualquer língua', 'Como dizem lá', 'Como você diz', 'Onde estou', 'Ler em', 'Como o chamam lá', 'Como os outros o chamam', 'Voltar ao globo', 'Línguas', 'Nomes', 'Grafias', 'Ainda não há lugar com esse nome', 'Sobre'),
  it: W('Come chiamano le persone il luogo in cui vivono? E come lo chiamano tutti gli altri?', 'Cerca un luogo, in qualsiasi lingua', 'Come si dice lì', 'Come dici tu', 'Dove sono', 'Leggi in', 'Come lo chiamano lì', 'Come lo chiamano gli altri', 'Torna al globo', 'Lingue', 'Nomi', 'Grafie', 'Ancora nessun luogo con questo nome', 'Informazioni'),
  nl: W('Hoe noemen mensen de plek waar ze wonen? En hoe noemt de rest van de wereld die?', 'Zoek een plaats, in elke taal', 'Zoals zij het zeggen', 'Zoals jij het zegt', 'Waar ik ben', 'Lezen in het', 'Hoe men het daar noemt', 'Hoe anderen het noemen', 'Terug naar de wereldbol', 'Talen', 'Namen', 'Spellingen', 'Nog geen plaats met die naam', 'Over Exonym'),
  pl: W('Jak ludzie nazywają miejsce, w którym mieszkają? A jak nazywają je inni?', 'Znajdź miejsce, w dowolnym języku', 'Tak jak mówią tam', 'Tak jak mówisz ty', 'Gdzie jestem', 'Czytaj po', 'Jak nazywają je tam', 'Jak nazywają je inni', 'Wróć do globusa', 'Języki', 'Nazwy', 'Pisownie', 'Nie ma jeszcze miejsca o tej nazwie', 'O atlasie'),
  ru: W('Как люди называют место, где живут? А как его называют все остальные?', 'Найдите место на любом языке', 'Как говорят там', 'Как говорите вы', 'Где я', 'Язык', 'Как его называют там', 'Как его называют другие', 'Вернуться к глобусу', 'Языки', 'Названия', 'Написания', 'Места с таким названием пока нет', 'Об атласе'),
  ar: W('ماذا يسمّي الناس المكان الذي يعيشون فيه؟ وماذا يسمّيه الآخرون؟', 'ابحث عن مكان، بأي لغة', 'كما يقولون هناك', 'كما تقول أنت', 'أين أنا', 'القراءة بـ', 'ماذا يسمّونه هناك', 'ماذا يسمّيه الآخرون', 'العودة إلى الكرة', 'اللغات', 'الأسماء', 'طرق الكتابة', 'لا يوجد مكان بهذا الاسم بعد', 'حول الأطلس'),
  hi: W('लोग जहाँ रहते हैं, उस जगह को क्या कहते हैं? और बाकी सब उसे क्या कहते हैं?', 'कोई जगह खोजें, किसी भी भाषा में', 'जैसा वे कहते हैं', 'जैसा आप कहते हैं', 'मैं कहाँ हूँ', 'भाषा', 'वहाँ के लोग इसे क्या कहते हैं', 'बाकी सब इसे क्या कहते हैं', 'ग्लोब पर लौटें', 'भाषाएँ', 'नाम', 'वर्तनियाँ', 'इस नाम की कोई जगह अभी नहीं है', 'परिचय'),
  id: W('Orang menyebut tempat tinggalnya apa? Dan orang lain menyebutnya apa?', 'Cari tempat, dalam bahasa apa pun', 'Seperti sebutan mereka', 'Seperti sebutan Anda', 'Lokasi saya', 'Baca dalam', 'Sebutan orang di sana', 'Sebutan orang lain', 'Kembali ke bola dunia', 'Bahasa', 'Nama', 'Ejaan', 'Belum ada tempat dengan nama itu', 'Tentang'),
  tr: W('İnsanlar yaşadıkları yere ne ad verir? Peki başkaları oraya ne der?', 'Bir yer bul, istediğin dilde', 'Onların dediği gibi', 'Senin dediğin gibi', 'Neredeyim', 'Okuma dili', 'Oradakiler ne diyor', 'Başkaları ne diyor', 'Küreye dön', 'Diller', 'Adlar', 'Yazılışlar', 'Bu adda bir yer henüz yok', 'Hakkında'),
  th: W('ผู้คนเรียกที่ที่ตนอยู่ว่าอะไร แล้วคนอื่น ๆ เรียกที่นั่นว่าอะไร', 'ค้นหาสถานที่ ในภาษาใดก็ได้', 'อย่างที่เขาเรียก', 'อย่างที่คุณเรียก', 'ฉันอยู่ที่ไหน', 'อ่านเป็นภาษา', 'คนที่นั่นเรียกว่าอะไร', 'คนอื่น ๆ เรียกว่าอะไร', 'กลับไปที่ลูกโลก', 'ภาษา', 'ชื่อ', 'ตัวสะกด', 'ยังไม่มีสถานที่ชื่อนี้', 'เกี่ยวกับ'),
  ja: W('人は自分の住む場所を何と呼ぶのか。ほかの人々は、そこを何と呼ぶのか。', '地名を探す（どの言語でも）', '現地の呼び名', 'あなたの呼び名', '現在地', '表示言語', '現地での呼び名', 'ほかの言語での呼び名', '地球儀に戻る', '言語', '名前', '表記', 'その名前の場所はまだありません', 'このサイトについて'),
  ko: W('사람들은 자기가 사는 곳을 뭐라고 부를까요? 다른 사람들은 그곳을 뭐라고 부를까요?', '어떤 언어로든 장소 찾기', '그곳 사람들의 말로', '당신의 말로', '내 위치', '표시 언어', '그곳에서 부르는 이름', '다른 곳에서 부르는 이름', '지구본으로 돌아가기', '언어', '이름', '표기', '아직 그런 이름의 장소가 없습니다', '소개'),
  'zh-Hans': W('人们怎么称呼自己住的地方？别人又怎么称呼它？', '用任何语言查找地名', '当地人的叫法', '你的叫法', '我的位置', '显示语言', '当地人怎么叫', '别处的人怎么叫', '返回地球仪', '语言', '名称', '写法', '还没有叫这个名字的地方', '关于'),
  'zh-Hant': W('人們怎麼稱呼自己住的地方？別人又怎麼稱呼它？', '用任何語言尋找地名', '當地人的叫法', '你的叫法', '我的位置', '顯示語言', '當地人怎麼叫', '別處的人怎麼叫', '返回地球儀', '語言', '名稱', '寫法', '還沒有叫這個名字的地方', '關於'),
};

// How the names of a place are shown, and counted: [one, several]
const V = (spoken, pick, endo, endos, exo, exos, places) => ({ spoken, pick, endonym: [endo, endos], exonym: [exo, exos], places });
// How a name was made; and clearing the filter, and no name in the languages chosen
const H = (sound, meaning, partly, characters, other, clear, missing) => ({ sound, meaning, partly, characters, other, clear, missing });
const MORE = {
  en: V('Most spoken', 'Choose languages', 'Endonym', 'Endonyms', 'Exonym', 'Exonyms', 'Places'),
  es: V('Más hablados', 'Elegir idiomas', 'Endónimo', 'Endónimos', 'Exónimo', 'Exónimos', 'Lugares'),
  fr: V('Les plus parlées', 'Choisir les langues', 'Endonyme', 'Endonymes', 'Exonyme', 'Exonymes', 'Lieux'),
  de: V('Meistgesprochen', 'Sprachen wählen', 'Endonym', 'Endonyme', 'Exonym', 'Exonyme', 'Orte'),
  pt: V('Mais faladas', 'Escolher línguas', 'Endônimo', 'Endônimos', 'Exônimo', 'Exônimos', 'Lugares'),
  it: V('Più parlate', 'Scegli le lingue', 'Endonimo', 'Endonimi', 'Esonimo', 'Esonimi', 'Luoghi'),
  nl: V('Meest gesproken', 'Talen kiezen', 'Endoniem', 'Endoniemen', 'Exoniem', 'Exoniemen', 'Plaatsen'),
  pl: V('Najpopularniejsze', 'Wybierz języki', 'Endonim', 'Endonimy', 'Egzonim', 'Egzonimy', 'Miejsca'),
  ru: V('Самые распространённые', 'Выбрать языки', 'Эндоним', 'Эндонимы', 'Экзоним', 'Экзонимы', 'Места'),
  ar: V('الأكثر تحدثًا', 'اختر اللغات', 'اسم محلي', 'أسماء محلية', 'اسم أجنبي', 'أسماء أجنبية', 'أماكن'),
  hi: V('सबसे ज़्यादा बोली जाने वाली', 'भाषाएँ चुनें', 'स्थानीय नाम', 'स्थानीय नाम', 'बाहरी नाम', 'बाहरी नाम', 'जगहें'),
  id: V('Paling banyak dituturkan', 'Pilih bahasa', 'Endonim', 'Endonim', 'Eksonim', 'Eksonim', 'Tempat'),
  tr: V('En çok konuşulanlar', 'Dil seç', 'Endonim', 'Endonim', 'Egzonim', 'Egzonim', 'Yer'),
  th: V('คนพูดมากที่สุด', 'เลือกภาษา', 'ชื่อท้องถิ่น', 'ชื่อท้องถิ่น', 'ชื่อที่คนอื่นเรียก', 'ชื่อที่คนอื่นเรียก', 'สถานที่'),
  ja: V('話者の多い順', '言語を選ぶ', '内名', '内名', '外名', '外名', '場所'),
  ko: V('많이 쓰는 언어', '언어 선택', '현지 이름', '현지 이름', '외부 이름', '외부 이름', '장소'),
  'zh-Hans': V('使用最多', '选择语言', '内名', '内名', '外名', '外名', '地点'),
  'zh-Hant': V('使用最多', '選擇語言', '內名', '內名', '外名', '外名', '地點'),
};
const HOW = {
  en: H('Goes by the sound', 'Translated', 'Partly translated', 'The same characters, read another way', 'Another name', 'Clear', 'No name in these languages'),
  es: H('Sigue el sonido', 'Traducido', 'Traducido en parte', 'Los mismos caracteres, leídos de otro modo', 'Otro nombre', 'Borrar', 'Sin nombre en estos idiomas'),
  fr: H('D’après le son', 'Traduit', 'Traduit en partie', 'Les mêmes caractères, lus autrement', 'Un autre nom', 'Effacer', 'Pas de nom dans ces langues'),
  de: H('Nach dem Klang', 'Übersetzt', 'Teilweise übersetzt', 'Dieselben Schriftzeichen, anders gelesen', 'Ein anderer Name', 'Zurücksetzen', 'Kein Name in diesen Sprachen'),
  pt: H('Segue o som', 'Traduzido', 'Traduzido em parte', 'Os mesmos caracteres, lidos de outro modo', 'Outro nome', 'Limpar', 'Sem nome nestas línguas'),
  it: H('Segue il suono', 'Tradotto', 'Tradotto in parte', 'Gli stessi caratteri, letti in altro modo', 'Un altro nome', 'Cancella', 'Nessun nome in queste lingue'),
  nl: H('Naar de klank', 'Vertaald', 'Deels vertaald', 'Dezelfde karakters, anders gelezen', 'Een andere naam', 'Wissen', 'Geen naam in deze talen'),
  pl: H('Według brzmienia', 'Przetłumaczona', 'Częściowo przetłumaczona', 'Te same znaki, czytane inaczej', 'Inna nazwa', 'Wyczyść', 'Brak nazwy w tych językach'),
  ru: H('По звучанию', 'Перевод', 'Частичный перевод', 'Те же иероглифы, другое чтение', 'Другое название', 'Сбросить', 'Нет названия на этих языках'),
  ar: H('بحسب النطق', 'مترجم', 'مترجم جزئيًا', 'الرموز نفسها بقراءة أخرى', 'اسم آخر', 'مسح', 'لا اسم بهذه اللغات'),
  hi: H('ध्वनि के अनुसार', 'अनूदित', 'आंशिक रूप से अनूदित', 'वही अक्षर, अलग उच्चारण', 'दूसरा नाम', 'हटाएँ', 'इन भाषाओं में कोई नाम नहीं'),
  id: H('Mengikuti bunyi', 'Diterjemahkan', 'Diterjemahkan sebagian', 'Aksara yang sama, dibaca berbeda', 'Nama lain', 'Hapus', 'Tidak ada nama dalam bahasa ini'),
  tr: H('Sese göre', 'Çeviri', 'Kısmen çeviri', 'Aynı karakterler, farklı okunuş', 'Başka bir ad', 'Temizle', 'Bu dillerde ad yok'),
  th: H('ถอดตามเสียง', 'แปลความหมาย', 'แปลบางส่วน', 'อักษรเดียวกัน อ่านต่างกัน', 'ชื่ออื่น', 'ล้าง', 'ไม่มีชื่อในภาษาเหล่านี้'),
  ja: H('音による', '意味の訳', '一部が意味の訳', '同じ漢字、別の読み', '別の名前', '解除', '選んだ言語の名前はありません'),
  ko: H('소리를 따름', '뜻을 번역함', '일부를 번역함', '같은 한자, 다른 읽기', '다른 이름', '지우기', '이 언어로 된 이름이 없습니다'),
  'zh-Hans': H('音译', '意译', '部分意译', '汉字相同，读音不同', '另一个名称', '清除', '这些语言中没有名称'),
  'zh-Hant': H('音譯', '意譯', '部分意譯', '漢字相同，讀音不同', '另一個名稱', '清除', '這些語言中沒有名稱'),
};
// When a name can't be fetched
const OFFLINE = {
  en: 'No connection just now', es: 'Sin conexión en este momento', fr: 'Pas de connexion pour le moment', de: 'Gerade keine Verbindung', it: 'Nessuna connessione al momento', pt: 'Sem ligação de momento', nl: 'Even geen verbinding', sv: 'Ingen anslutning just nu', pl: 'Brak połączenia', ru: 'Нет соединения', uk: 'Немає з’єднання', tr: 'Şu anda bağlantı yok', el: 'Δεν υπάρχει σύνδεση',
  ar: 'لا يوجد اتصال الآن', fa: 'اتصال برقرار نیست', he: 'אין חיבור כרגע', ur: 'اس وقت رابطہ نہیں ہے', hi: 'अभी कनेक्शन नहीं है', bn: 'এখন সংযোগ নেই', id: 'Tidak ada koneksi saat ini', vi: 'Hiện không có kết nối', th: 'ไม่มีการเชื่อมต่อในขณะนี้', sw: 'Hakuna muunganisho kwa sasa', ja: '現在接続できません', ko: '지금은 연결할 수 없습니다', 'zh-Hans': '目前无法连接', 'zh-Hant': '目前無法連線',
};
for (const k in WORDS) Object.assign(WORDS[k], MORE[k], HOW[k], { offline: OFFLINE[k] ?? OFFLINE.en });
