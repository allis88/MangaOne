"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import MermaidWorkflow from "@/components/MermaidWorkflow";

const slideTimes = [
  "0:00–0:45",
  "0:45–1:05",
  "1:05–1:25",
  "1:25–1:45",
  "1:45–3:15",
  "3:15–4:15",
  "4:15–5:30",
  "5:30–7:00",
  "7:00–8:30",
];

const slideNames = [
  "MangaOne",
  "Arkitektur",
  "Klasser",
  "Databas",
  "Hela workflow",
  "Kodflöde",
  "Lokal AI",
  "Testning",
  "Avslutning",
];

const classGroups = [
  ["Domänmodeller", "MangaSeries · Chapter · ChapterProgress · LibraryEntry · Comment · User · UserAvatar", "Beskriver själva systemets data och affärsregler."],
  ["Autentisering", "Roles · AuthService · PasswordHasher · Totp · UserAvatar · ImageValidator", "Hantera identitet, roller, lösenord, 2FA och profilbilder."],
  ["Tjänster", "MangaService · ReadingService · CommentService · ManagementService", "Samordnar HTTP-funktioner, behörighet och affärslogik."],
  ["Rekommendationer", "RecommendationService · Recommender · CommunityTaste · AiCache", "Rankar serier från läsdata, smak och AI-embeddings."],
  ["Lokal AI", "AssistantService · OllamaClient · AiOptions · ChatIntent · TitleMatcher · LanguageDetector", "Säker chatt, status, embedding och språkhantering via Ollama."],
  ["Datalager", "MangaOneDb · IMangaRepository · IReadingRepository · ICommentRepository · IUserRepository", "EF Core och SQLite via gränssnittade repository-klasser."],
] as const;

function SlideTitle({ number, title, subtitle }: { number: number; title: string; subtitle: string }) {
  return (
    <div className="mb-7 border-b border-slate-800 pb-5">
      <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.18em] text-sky-300">
        <span>Bild {String(number + 1).padStart(2, "0")}</span>
        <span className="h-px w-8 bg-sky-400/40" />
        <span className="text-slate-500">{slideTimes[number]}</span>
      </div>
      <h1 className="mt-3 max-w-5xl font-display text-3xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl">{title}</h1>
      <p className="mt-3 max-w-4xl text-sm leading-6 text-slate-400 sm:text-base">{subtitle}</p>
    </div>
  );
}

function TalkTrack({ children }: { children: ReactNode }) {
  return (
    <aside className="mt-6 grid gap-2 border-l-2 border-sky-400/70 bg-slate-900/30 px-5 py-4 sm:grid-cols-[90px_1fr] sm:items-start">
      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-300">Att säga</p>
      <p className="text-sm leading-6 text-slate-300 sm:text-[15px]">{children}</p>
    </aside>
  );
}

function Diagram({ src, alt, downloadName }: { src: string; alt: string; downloadName: string }) {
  return (
    <figure className="overflow-hidden border border-slate-800 bg-[#0a1020] shadow-2xl shadow-black/10">
      <a href={src} target="_blank" rel="noreferrer" title="Öppna diagrammet i en egen flik">
        <Image src={src} alt={alt} width={1480} height={820} className="h-auto max-h-[58vh] w-full object-contain" priority />
      </a>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3 text-xs text-slate-400">
        <span>{alt}</span>
        <a href={src} download={downloadName} className="font-semibold text-indigo-200 hover:text-white">Ladda ner diagram ↗</a>
      </figcaption>
    </figure>
  );
}

function CodeCard({ title, file, children }: { title: string; file: string; children: ReactNode }) {
  return (
    <article className="overflow-hidden border border-slate-800 bg-[#0a1020]">
      <div className="border-b border-white/10 px-4 py-3">
        <p className="text-sm font-semibold text-white">{title}</p>
        <p className="mt-1 font-mono text-[11px] text-slate-500">{file}</p>
      </div>
      <pre className="overflow-x-auto p-4 text-xs leading-6 text-emerald-100 sm:text-sm"><code>{children}</code></pre>
    </article>
  );
}

export default function PresentationPage() {
  const [slide, setSlide] = useState(0);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select, button, a"))) return;
      if (event.key === "ArrowRight" || event.key === " ") {
        event.preventDefault();
        setSlide((current) => Math.min(current + 1, slideTimes.length - 1));
      } else if (event.key === "ArrowLeft") {
        setSlide((current) => Math.max(current - 1, 0));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const progress = ((slide + 1) / slideTimes.length) * 100;

  return (
    <main className="min-h-screen bg-[#090d16] text-slate-200 selection:bg-sky-400/30">
      <header className="sticky top-0 z-20 border-b border-slate-800/90 bg-[#090d16]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <a href="#presentation" className="flex items-center gap-3">
            <span className="grid size-9 place-items-center border border-sky-300/25 bg-sky-300/10 font-display text-sm font-bold text-sky-200">M1</span>
            <span className="hidden text-xs font-bold uppercase tracking-[0.16em] text-slate-300 sm:block">MangaOne <span className="text-slate-600">/ presentation</span></span>
          </a>
          <div className="flex items-center gap-4">
            <span className="font-mono text-xs text-slate-400">{String(slide + 1).padStart(2, "0")} <span className="text-slate-600">/</span> 09</span>
            <span className="border-l border-slate-700 pl-4 text-xs font-semibold text-slate-400">9 minuter</span>
          </div>
        </div>
        <div className="h-[2px] bg-slate-900"><div className="h-full bg-sky-400 transition-[width] duration-300" style={{ width: `${progress}%` }} /></div>
      </header>

      <div id="presentation" className="mx-auto max-w-[1380px] px-5 pb-10 pt-6 sm:px-8 sm:pt-8">
        <nav className="no-scrollbar mb-7 flex gap-1 overflow-x-auto border-b border-slate-800 pb-3" aria-label="Välj presentationsbild">
          {slideNames.map((name, index) => (
            <button key={name} onClick={() => setSlide(index)} aria-current={slide === index ? "step" : undefined} className={`relative shrink-0 px-3 py-2 text-xs font-semibold transition sm:px-4 ${slide === index ? "text-sky-200" : "text-slate-500 hover:text-slate-200"}`}>
              <span className="mr-1.5 font-mono text-[10px] opacity-60">{String(index + 1).padStart(2, "0")}</span>{name}
              {slide === index && <span className="absolute inset-x-3 -bottom-3 h-0.5 bg-sky-400" />}
            </button>
          ))}
        </nav>

        <div key={slide} className="animate-[fade-in_250ms_ease-out]">
          {slide === 0 && (
            <section>
              <SlideTitle number={slide} title="MangaOne – en fullstackapp för manga" subtitle="En färdig introduktion till projektets mål, målgrupper och viktigaste funktioner." />
              <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
                <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-indigo-400/[0.12] via-[#111a2b] to-cyan-300/[0.06] p-7 sm:p-10">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-200">Projektets idé</p>
                  <h2 className="mt-4 max-w-3xl font-display text-3xl font-bold leading-tight text-white sm:text-5xl">Hitta en serie. Läs ett kapitel. Fortsätt där du slutade.</h2>
                  <p className="mt-5 max-w-2xl text-base leading-7 text-slate-300">MangaOne är en webbapp för att upptäcka manga, hålla ordning på sitt bibliotek och spara läsframsteg. Publisher lägger till serier och kapitel; admin granskar publicerat innehåll.</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                  {[
                    ["Läsare", "Söker bland godkända serier, sparar favoriter och lässtatus samt fortsätter från senaste sidan."],
                    ["Publisher", "Skapar och hanterar egna serier och kapitel."],
                    ["Admin", "Godkänner eller avslår serier och hanterar användare och innehåll."],
                  ].map(([role, desc]) => (
                    <article key={role} className="rounded-2xl border border-white/10 bg-[#111a2b] p-5">
                      <p className="font-display text-lg font-bold text-white">{role}</p>
                      <p className="mt-1 text-sm leading-6 text-slate-400">{desc}</p>
                    </article>
                  ))}
                </div>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {["Next.js + React", "C# / ASP.NET Core", "EF Core + LINQ", "SQLite"].map((item) => <div key={item} className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-4 py-3 text-center text-xs font-semibold text-slate-300 sm:text-sm">{item}</div>)}
              </div>
              <TalkTrack>MangaOne löser ett enkelt problem för manga-läsare: att hitta serier och komma ihåg vad man läser och var man slutade. Appen har också roller för publicister och administratörer, så innehållet kan hanteras och granskas.</TalkTrack>
            </section>
          )}

          {slide === 1 && (
            <section>
              <SlideTitle number={slide} title="Så är hela systemet uppbyggt" subtitle="Varje lager har ett avgränsat ansvar. Pilen följer ett konkret anrop när läsaren byter sida." />
              <Diagram src="/diagrams/system-map.svg?v=2" alt="Systemkarta: React → API → ReadingService → repository → SQLite" downloadName="mangaone-system-map.svg" />
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-cyan-200/10 bg-cyan-200/[0.04] p-4"><p className="text-xs font-bold text-cyan-200">FRONTEND</p><p className="mt-1 text-sm text-slate-300">Next.js-sidor och React-komponenter samlar in handlingar och visar data.</p></div>
                <div className="rounded-xl border border-violet-200/10 bg-violet-200/[0.04] p-4"><p className="text-xs font-bold text-violet-200">BACKEND</p><p className="mt-1 text-sm text-slate-300">Minimal API tar emot HTTP; Core-tjänster tillämpar projektets regler.</p></div>
                <div className="rounded-xl border border-amber-200/10 bg-amber-200/[0.04] p-4"><p className="text-xs font-bold text-amber-200">DATALAGER</p><p className="mt-1 text-sm text-slate-300">EF Core mappar C#-klasser till SQLite-tabeller och sparar ändringar.</p></div>
              </div>
              <TalkTrack>Frontend och backend är separata. React anropar API:t med HTTP och JSON. ASP.NET Core kopplar anropet till en service; servicen använder repositoryn. Repositoryn använder EF Core och SQLite. Det gör att UI, regler och databas inte behöver ligga i samma klass.</TalkTrack>
            </section>
          )}

          {slide === 2 && (
            <section>
              <SlideTitle number={slide} title="UML: vilka klasser samarbetar?" subtitle="Modellklasserna beskriver domänen. Relationerna visar hur användare, serier och läsdata hänger ihop." />
              <Diagram src="/diagrams/class-model.svg?v=2" alt="UML-klassdiagram över MangaOne-domänmodellen" downloadName="mangaone-class-model.svg" />
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {classGroups.map(([name, classes, description], index) => (
                  <article key={name} className="border border-slate-800 bg-slate-900/35 p-5">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-sm font-bold text-white">{name}</h2>
                      <span className="font-mono text-[10px] text-sky-400/70">0{index + 1}</span>
                    </div>
                    <p className="mt-3 font-mono text-[11px] leading-5 text-sky-200">{classes}</p>
                    <p className="mt-3 border-t border-slate-800 pt-3 text-xs leading-5 text-slate-400">{description}</p>
                  </article>
                ))}
              </div>
              <TalkTrack>MangaSeries äger sina Chapter. User och MangaSeries är många-till-många, så LibraryEntry blir kopplingstabellen som kan spara lässtatus och favorit. ChapterProgress kopplar i stället en användare till ett kapitel och håller reda på läst-status och sida. ReadingService använder IReadingRepository; i den här appen är implementationen SqliteReadingRepository.</TalkTrack>
            </section>
          )}

          {slide === 3 && (
            <section>
              <SlideTitle number={slide} title="Databasmodell: relationerna blir tabeller" subtitle="MangaOneDb konfigurerar primärnycklar, främmande nycklar, unika index och raderingsregler med EF Core." />
              <Diagram src="/diagrams/database-er.svg?v=2" alt="ER-diagram för MangaOnes SQLite-databas" downloadName="mangaone-database-er.svg" />
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <article className="rounded-xl border border-white/10 bg-[#111a2b] p-4"><p className="text-xs font-bold text-cyan-200">EN- TILL-MÅNGA</p><p className="mt-2 text-sm text-slate-300">MangaSeries → Chapters. Varje kapitel pekar på sin serie med MangaSeriesId.</p></article>
                <article className="rounded-xl border border-white/10 bg-[#111a2b] p-4"><p className="text-xs font-bold text-violet-200">MÅNGA-TILL-MÅNGA</p><p className="mt-2 text-sm text-slate-300">User ↔ MangaSeries via LibraryEntries. Unikt par: UserId + MangaSeriesId.</p></article>
                <article className="rounded-xl border border-white/10 bg-[#111a2b] p-4"><p className="text-xs font-bold text-emerald-200">DESIGNVAL</p><p className="mt-2 text-sm text-slate-300">Lässtatus ligger i en kopplingstabell så varje användare kan ha en egen status för samma serie.</p></article>
              </div>
              <TalkTrack>En serie kan ha många kapitel, därför finns MangaSeriesId som främmande nyckel i Chapters. Användare och serier har många-till-många-relation, eftersom många läsare kan följa många serier. LibraryEntries gör relationen till tabell och bär läsarens egna status. Ett unikt index hindrar dubbla poster för samma användare och serie.</TalkTrack>
            </section>
          )}

          {slide === 4 && (
            <section>
              <SlideTitle number={slide} title="UML-aktivitet: hela projektets workflow" subtitle="En huvudkedja plus tydliga grenar för läsning, AI och publicering – med beslut och datalagring." />
              <MermaidWorkflow />

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {[
                  ["LÄSARE", "Välj serie → öppna kapitel → spara sida", "blue"],
                  ["AI", "Analysera läsdata → ge förslag eller chattsvar", "violet"],
                  ["PUBLICERA", "Skapa innehåll → adminbeslut → synlig serie", "gold"],
                ].map(([title, text, tone]) => (
                  <article key={title} className={`border p-4 ${tone === "blue" ? "border-cyan-200/15 bg-cyan-200/[0.04]" : tone === "violet" ? "border-violet-200/15 bg-violet-200/[0.04]" : "border-amber-200/15 bg-amber-200/[0.04]"}`}>
                    <p className={`text-[10px] font-bold tracking-[0.16em] ${tone === "blue" ? "text-cyan-200" : tone === "violet" ? "text-violet-200" : "text-amber-200"}`}>{title}</p>
                    <p className="mt-2 text-sm leading-6 text-slate-300">{text}</p>
                  </article>
                ))}
              </div>

              <TalkTrack>Det här är projektets UML-aktivitetsflöde i en Mermaid-karta. Användaren börjar med identitet och roll, Frontend skickar HTTP-anrop och ASP.NET Core kontrollerar cookie, behörighet och affärsregler. Beslutsrutorna visar 2FA, giltig lässida och adminbeslut. Läsning, kommentarer och AI kan utlösa EF Core-skrivningar till SQLite. Om Ollama saknas fortsätter appen med ren läs- och genrelogik.</TalkTrack>
            </section>
          )}

          {slide === 5 && (
            <section>
              <SlideTitle number={slide} title="Sekvensdiagram: spara läsarens sida" subtitle="Följ ett enda konkret exempel: användaren går till sida 7 i kapitel 42 och appen sparar positionen." />
              <Diagram src="/diagrams/reading-sequence.svg?v=2" alt="UML-sekvensdiagram för sparad läsposition" downloadName="mangaone-reading-sequence.svg" />
              <div className="mt-4 grid gap-3 lg:grid-cols-3">
                <CodeCard title="1 · Frontend skickar PATCH" file="frontend/src/lib/api.ts">
                  {`request<ChapterItem>(\n  \`/api/chapters/\${id}/progress\`,\n  { method: "PATCH", body: json({ lastReadPage }) }\n);`}
                </CodeCard>
                <CodeCard title="2 · Service tillämpar regler" file="MangaOne.Core/ReadingService.cs">
                  {`var progress = reading.GetChapterProgress(userId, chapterId)\n  ?? new ChapterProgress(userId, chapterId);\nprogress.SetPage(page, chapter.PageUrls.Count);\nreading.SaveProgress(progress);`}
                </CodeCard>
                <CodeCard title="3 · Repository sparar data" file="MangaOne.Core/SqliteReadingRepository.cs">
                  {`if (progress.Id == 0) db.Progress.Add(progress);\nelse db.Progress.Update(progress);\ndb.SaveChanges();`}
                </CodeCard>
              </div>
              <TalkTrack>När sidnumret ändras skickar ReaderScreen ett PATCH-anrop. Program.cs skickar värdena till ReadingService.SavePage. Tjänsten hämtar kapitlet och den befintliga läspositionen, eller skapar en ny ChapterProgress. SetPage validerar sidnumret. Repositoryn skriver sedan till SQLite och API:t svarar med uppdaterad lässtatus.</TalkTrack>
            </section>
          )}

          {slide === 6 && (
            <section>
              <SlideTitle number={slide} title="Lokal AI med Ollama" subtitle="Projektet använder AI lokalt på datorn eller i en Docker-tjänst. Om AI:t är avstängd fortsätter webbplatsen att fungera med vanlig logik." />
              <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
                <div className="rounded-3xl border border-violet-200/15 bg-gradient-to-br from-violet-300/[0.10] to-cyan-300/[0.04] p-6 sm:p-8">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-200">Två lokala modeller</p>
                  <div className="mt-5 space-y-3">
                    <article className="rounded-2xl border border-white/10 bg-[#0a1020] p-4"><p className="font-mono text-sm font-bold text-white">qwen2.5:3b</p><p className="mt-1 text-sm leading-6 text-slate-400">Chattmodellen svarar på frågor, förklarar termer och skriver personliga smakinsikter.</p></article>
                    <article className="rounded-2xl border border-white/10 bg-[#0a1020] p-4"><p className="font-mono text-sm font-bold text-white">nomic-embed-text</p><p className="mt-1 text-sm leading-6 text-slate-400">Embeddingmodellen omvandlar seriebeskrivningar till vektorer för innehållslikhet.</p></article>
                  </div>
                  <p className="mt-5 text-sm leading-6 text-slate-300">Ollama körs lokalt på <span className="font-mono text-cyan-100">http://localhost:11434</span>. Docker-versionen når Ollama via <span className="font-mono text-cyan-100">ollama:11434</span> eller <span className="font-mono text-cyan-100">host.docker.internal</span>.</p>
                </div>
                <div className="space-y-3">
                  {[
                    ["1 · Status", "OllamaClient.GetStatusAsync() kontrollerar att Ollama kör och att båda modellerna finns."],
                    ["2 · Embedding", "RecommendationService omvandlar godkända seriers titel, författare, genre och beskrivning till vektorer."],
                    ["3 · Ranking", "Recommender kombinerar betydelselika vektorer, genre, läshistorik, favoriter och community-smak."],
                    ["4 · Säker chat", "AssistantService skickar bara godkänd katalogdata till modellen och blockerar frågor utanför mangahemsidan."],
                    ["5 · Svar", "OllamaClient strömmar chattens svar token för token till ChatBubble i React."],
                  ].map(([title, text]) => (
                    <article key={title} className="rounded-xl border border-white/[0.08] bg-[#111a2b] p-4"><p className="text-xs font-bold text-violet-200">{title}</p><p className="mt-1 text-sm leading-6 text-slate-300">{text}</p></article>
                  ))}
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-emerald-200/10 bg-emerald-200/[0.04] p-4 text-sm text-slate-300"><strong className="text-emerald-200">Lokal:</strong> appen startar Ollama på datorn och använder <span className="font-mono">appsettings.json</span>.</div>
                <div className="rounded-xl border border-cyan-200/10 bg-cyan-200/[0.04] p-4 text-sm text-slate-300"><strong className="text-cyan-200">Docker:</strong> docker-compose-ai.yml laddar modeller i en persistent <span className="font-mono">ollama-models</span>-volym.</div>
                <div className="rounded-xl border border-amber-200/10 bg-amber-200/[0.04] p-4 text-sm text-slate-300"><strong className="text-amber-200">Offline:</strong> chatten visar offline; rekommendationer använder genre- och läslogik istället.</div>
              </div>
              <TalkTrack>MangaOne har en riktig lokal AI-integration med Ollama. Chatten använder qwen2.5:3b, medan nomic-embed-text gör serier sökbara efter betydelse. Ollama kan vara installerat direkt på datorn eller köras i Docker. Om modellen inte är tillgänglig faller appen tillbaka till rekommendationer utan AI, så hela hemsidan fortfarande fungerar.</TalkTrack>
            </section>
          )}

          {slide === 7 && (
            <section>
              <SlideTitle number={slide} title="Testning, regler och felhantering" subtitle="Visa vad som är automatiserat och vad du själv verifierar genom att använda appen." />
              <div className="grid gap-4 lg:grid-cols-2">
                <article className="rounded-2xl border border-emerald-200/15 bg-emerald-200/[0.045] p-6">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">Automatiserade tester · dotnet test</p>
                  <h2 className="mt-3 font-display text-xl font-bold text-white">RecommenderTests</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-300">Testar exempelvis att läshistorik påverkar förslag, att färdiglästa serier filtreras bort och att populära serier används när historik saknas.</p>
                  <h2 className="mt-5 font-display text-xl font-bold text-white">TitleMatcherTests</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-300">Testar att chatten hittar mangatitlar trots stavfel och ignorerar meddelanden utan någon titel ur katalogen.</p>
                  <h2 className="mt-5 font-display text-xl font-bold text-white">ChatIntentTests</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-300">Kontrollerar att känsliga, otillåtna eller utanför-katalogen-frågor får säkra svar.</p>
                  <h2 className="mt-5 font-display text-xl font-bold text-white">CommunityTasteTests</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-300">Verifierar hur läsdata från andra användare påverkar rekommandationsresultatet.</p>
                </article>
                <div className="space-y-4">
                  <article className="rounded-2xl border border-rose-200/15 bg-rose-200/[0.045] p-6">
                    <p className="text-xs font-bold uppercase tracking-wider text-rose-200">Backendvalidering → HTTP-fel</p>
                    <p className="mt-3 text-sm leading-6 text-slate-300">ChapterProgress.SetPage stoppar sidnummer under 1 eller över kapitlets sidantal. Program.cs Handle fångar ArgumentException och svarar <span className="font-mono text-rose-100">400 Bad Request</span> med ett felmeddelande.</p>
                  </article>
                  <article className="rounded-2xl border border-cyan-200/15 bg-cyan-200/[0.045] p-6">
                    <p className="text-xs font-bold uppercase tracking-wider text-cyan-200">LINQ-exempel · läs en användares framsteg</p>
                    <pre className="mt-3 overflow-x-auto font-mono text-xs leading-6 text-cyan-50"><code>{`db.Progress.AsNoTracking()\n  .FirstOrDefault(p =>\n    p.UserId == userId &&\n    p.ChapterId == chapterId);`}</code></pre>
                    <p className="mt-2 text-xs leading-5 text-slate-400">Hämtar en matchande rad utan att EF Core spårar ändringar. Ändringar sparas separat via Add/Update + SaveChanges().</p>
                  </article>
                </div>
              </div>
              <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.025] p-4 text-sm leading-6 text-slate-300"><strong className="text-white">Beständig lagring:</strong> läsdata ligger i SQLite-filen <span className="font-mono text-emerald-100">mangaone.db</span>. Visa den praktiskt genom att spara en sida, ladda om appen och kontrollera att läspositionen finns kvar.</div>
              <TalkTrack>Tester verifierar både rekommendationslogik och att titlar hittas rätt. Backend skyddar också data: ett sidnummer utanför kapitlet blir ett tydligt 400-fel. Läspositionen sparas i ChapterProgress till SQLite. Jag visar att den finns kvar efter omladdning för att kontrollera beständig lagring.</TalkTrack>
            </section>
          )}

          {slide === 8 && (
            <section>
              <SlideTitle number={slide} title="Tack för att ni lyssnade" subtitle="Frågor är välkomna." />
              <div className="grid min-h-[420px] place-items-center rounded-3xl border border-indigo-200/15 bg-gradient-to-br from-indigo-400/[0.12] via-[#111a2b] to-cyan-300/[0.06] p-8 text-center sm:p-12">
                <div>
                  <p className="font-display text-5xl font-bold leading-tight text-white sm:text-7xl">Tack för att ni lyssnade</p>
                  <p className="mt-5 text-lg text-slate-300 sm:text-xl">MangaOne</p>
                  <p className="mt-8 text-sm font-semibold text-indigo-200">Frågor?</p>
                </div>
              </div>
              <TalkTrack>Tack för att ni lyssnade. Är det några frågor?</TalkTrack>
            </section>
          )}
        </div>

        <footer className="mt-9 flex items-center justify-between border-t border-slate-800 pt-5">
          <button onClick={() => setSlide((current) => Math.max(0, current - 1))} disabled={slide === 0} className="border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-slate-500 hover:bg-slate-800/40 disabled:cursor-not-allowed disabled:opacity-30">← Föregående</button>
          <p className="hidden font-mono text-[10px] uppercase tracking-[0.14em] text-slate-600 sm:block">Piltangenter / mellanslag</p>
          <button onClick={() => setSlide((current) => Math.min(slideTimes.length - 1, current + 1))} disabled={slide === slideTimes.length - 1} className="bg-sky-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-30">Nästa bild →</button>
        </footer>
      </div>
    </main>
  );
}
