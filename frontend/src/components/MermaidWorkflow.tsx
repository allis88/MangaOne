"use client";

import { useEffect, useRef, useState } from "react";

const diagram = `flowchart LR
  Start([Start MangaOne]) --> Auth[Registrera eller logga in]
  Auth --> Password{Losenord OK?}
  Password -->|Ja| TwoFA{2FA aktiverat?}
  Password -->|Nej| LoginError[Visa loginfel]
  LoginError --> Auth
  TwoFA -->|Ja| Verify[Verifiera 2FA-kod]
  TwoFA -->|Nej| Cookie[Skapa HttpOnly-cookie]
  Verify --> Cookie
  Cookie --> Role{Las anvandarens roll}

  Role -->|Reader| Reader[Oppna Reader-vy]
  Role -->|Publisher| Publisher[Oppna Publisher-vy]
  Role -->|Admin| Admin[Oppna Admin-vy]

  Reader --> Browse[Sok manga och oppna kapitel]
  Browse --> Reading{Ar sidan giltig?}
  Reading -->|Ja| SaveProgress[Spara lasstatus och senaste sida]
  Reading -->|Nej| PageError[400 Bad Request]
  SaveProgress --> DB[(SQLite via EF Core)]
  PageError --> Browse

  Reader --> Comments[Skriv kommentar]
  Comments --> CommentService[CommentService]
  CommentService --> DB

  Reader --> Chat[Stall Manga Buddy]
  Chat --> Assistant[AssistantService]
  Assistant --> Ollama[Ollama]
  Ollama --> ChatAnswer[Straumma chattsvar]
  ChatAnswer --> Reader

  Publisher --> Create[Skapa eller andra serie eller kapitel]
  Create --> Access{Har publisher aganderatt?}
  Access -->|Nej| Forbidden[403 Forbidden]
  Access -->|Ja| MangaService[MangaService]
  MangaService --> Pending[Status: pending]
  Pending --> DB
  Pending --> AdminReview[Admin granskar seriens]

  Admin --> AdminReview
  AdminReview --> Decision{Godkan eller avslan?}
  Decision -->|Godkann| Approved[Status: approved]
  Decision -->|Avslan| Rejected[Status: rejected + orsak]
  Approved --> DB
  Rejected --> DB
  Approved --> ReaderCatalog[Serien syns for lasare]

  Reader --> Recommendations[Hamhals rekomendationer]
  Recommendations --> RecommendationService[RecommendationService]
  RecommendationService --> Recommender[Recommender + Taste]
  Recommender --> Ollama
  Ollama --> DB

  classDef actor fill:#111A2B,stroke:#67D4FF,color:#FFFFFF,stroke-width:2px;
  classDef decision fill:#151A2D,stroke:#EB7A91,color:#FFFFFF,stroke-width:2px;
  classDef core fill:#111A2B,stroke:#9D91FF,color:#FFFFFF,stroke-width:2px;
  classDef ai fill:#111A2B,stroke:#B6AFFF,color:#FFFFFF,stroke-width:2px;
  classDef db fill:#111A2B,stroke:#40D5A1,color:#FFFFFF,stroke-width:2px;
  classDef publisher fill:#111A2B,stroke:#E6B95D,color:#FFFFFF,stroke-width:2px;

  class Start,Reader,Publisher,Admin actor;
  class Password,TwoFA,Role,Reading,Access,Decision decision;
  class Auth,Verify,Cookie,ReaderCatalog,Browse,SaveProgress,Comments,CommentService,Create,MangaService,AdminReview,Pending,Approved,Rejected core;
  class Chat,Assistant,Ollama,ChatAnswer,Recommendations,RecommendationService,Recommender ai;
  class DB db;
  class LoginError,PageError,Forbidden publisher;`;

export default function MermaidWorkflow() {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function render() {
      if (!ref.current) return;
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "base",
          securityLevel: "strict",
          flowchart: { htmlLabels: true, curve: "basis", nodeSpacing: 28, rankSpacing: 38 },
          themeVariables: {
            fontFamily: "Arial, sans-serif",
            background: "#090D16",
            primaryColor: "#111A2B",
            primaryTextColor: "#FFFFFF",
            primaryBorderColor: "#53688E",
            lineColor: "#91A5C9",
            secondaryColor: "#151A2D",
            tertiaryColor: "#111A2B",
          },
        });
        const id = `workflow-${Math.random().toString(36).slice(2)}`;
        const { svg } = await mermaid.render(id, diagram);
        if (!cancelled && ref.current) ref.current.innerHTML = svg;
      } catch (renderError) {
        if (!cancelled) setError(renderError instanceof Error ? renderError.message : "Mermaid kunde inte renderas.");
      }
    }

    void render();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-[520px] overflow-auto border border-slate-800 bg-[#090D16] p-3">
      {error ? <p className="p-6 text-sm text-rose-300">{error}</p> : <div ref={ref} className="min-w-[1050px] [&_svg]:h-auto [&_svg]:w-full" />}
    </div>
  );
}
