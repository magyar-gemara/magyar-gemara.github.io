# names (people, places) that get a capital letter in the transliteration: data/names.json {vocalised form: letters of prefix}
import json,re,collections,unicodedata
T=json.load(open('data/taanit.json')); cnt=collections.Counter(re.sub(r"[()\[\]]",'',w) for a in T['amudim'] for w in a['w'])
sk=lambda w:re.sub('[^א-ת]','',w)
# unambiguous spellings
S=set('''יהודה יוחנן יוסי יצחק יהושע נחמן גמליאל שמעון מאיר חנינא חסדא אלעזר אליעזר פפא הונא שמואל אשי חייא עקיבא אמי יוסף בתירה נחמני אדא זירא ששת אבהו אסי ישמעאל דוסא שילא ירמיה אידי אושעיא חנניה אבין כהנא גוריא שילת אחא גוריון נבט יונתן המנונא קטינא בנימין חלפתא תרדיון צרויה נחוניא ברכיה תנחום פזי קפרא שישא ינאי זבדא יהוצדק חלקיה אלישיב לולייני עזאי חננאל פתואל נהילאי זביד בנאה חנילאי הושעיא שימי דניאל דימי אלעאי אילעאי חידקא זעירא זעירי עוקבא צדוק מחסיא חנא ססרטאי יפונה חנניא טוביה שמוע טרפון פרטא ברוקא זריקא אפיקא ספרא אילפי פנחס ליואי חיננא מנשיא גיורי
אברהם יעקב משה אהרן דוד שלמה אליהו אלישע מרים שאול שמשון חוני נחום נקדימון אחאב איזבל ישראל ירושלים ציון בבל נינוה מצרים פרעה עמון מואב סיני נהרדעא סורא פומבדיתא לוד ציפורי טבריא רבא אביי רבינא רבה הלל שמאי יפתח שבנא חזקיה מנשה אפרים ראובן נפתלי כלב גדעון ירבעם יואל ישעיה יחזקאל עזרא נחמיה מרדכי אסתר המן אדריינוס טיטוס טורנוסרופוס אפוסטמוס ביתר יבנה שושן כנען אדום ארם אשור סדום גבעון יריחו חברון שילה כרמל לבנון ירדן פרת חידקל דמשק מדין עמלק פלשת אמוריים יעקוב מתתיהו נבוכדנצר נבוזראדן גדליה אחיקם הורקנוס ארדשיר'''.split())
# spellings that are also ordinary words: only these vocalised forms
X=set(unicodedata.normalize('NFC',x) for x in 'לֵוִי חָמָא חָנָה חָנָן נָתָן אַבָּא מַתְנָה שָׁטַח אוּמָּנָא מָנִי קִישׁ סַלָּא נוּן חַגַּי מָנוֹחַ מָרִי פְּדָת רֵכָב לָקִישׁ אַהֲבָה זוּטְרָא יוֹנָה נֹחַ לוֹט'.split())
NOT=set(unicodedata.normalize('NFC',x) for x in 'לִשְׁאוֹל מִלִּשְׁאוֹל שְׁאוֹל וַיִּפְתַּח לְמִיפְתַּח מִיפְּתַח יִבָּנֶה שֶׁיִּבָּנֶה לְאַהֲבָה דְּמִטּוּבֵיהּ בְּסִפְרָא סָפְרָא וְרָבָה'.split())
out={}
for w in cnt:
    s=sk(w)
    if s in S or w in X: out[w]=0; continue
    m=re.match('([ולדכבמש][\u0591-\u05c7]*)(.*)$',w)
    if m and (sk(m[2]) in S or re.sub('^(.)\u05bc',r'\1',m[2]) in X or m[2] in X) and len(sk(m[2]))>2: out[w]=1
    m=re.match('([ולדכבמש][\u0591-\u05c7]*[לדכבמש][\u0591-\u05c7]*)(.*)$',w)
    if w not in out and m and sk(m[2]) in S and len(sk(m[2]))>3: out[w]=2
for w in NOT: out.pop(w,None)
json.dump(out,open('data/names.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(out),sum(cnt[w] for w in out)); print(' '.join(f'{w}{"" if not k else "+"+str(k)}:{cnt[w]}' for w,k in sorted(out.items(),key=lambda x:-cnt[x[0]])))
