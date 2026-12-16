# Mind Palace: Product Vision & Design Brief

> Source of truth for product intent. Written by the project owner; edits only with their agreement.
> Section 8 was updated on 2026-12-15 to reflect [ADR-0001](../adr/0001-postgresql-with-pgvector.md) (MySQL → PostgreSQL + pgvector) and [ADR-0006](../adr/0006-drizzle-orm.md) (Prisma → Drizzle).

## 1. The idea

Mind Palace is a personal Second Brain: a beautiful, immersive environment where I can capture, organize, connect, explore and grow my knowledge.

The central idea is to turn my personal knowledge into a visual universe.

Instead of keeping disconnected notes, bookmarks, documents and ideas scattered across different applications, Mind Palace brings everything together into one interconnected space.

Every saved thought or piece of information becomes part of a larger knowledge universe. Over time, that universe grows and reveals relationships, patterns and ideas that might otherwise remain unnoticed.

**Core tagline: Your mind, made visible.**

The product should feel like exploring your own mind, rather than managing another productivity tool.

## 2. Purpose

I want a place where I can:

- Save thoughts, ideas, notes, articles, bookmarks and documents.
- Organize knowledge into subjects and collections.
- Connect related ideas and information.
- Visually explore how different areas of knowledge relate.
- Search and rediscover things I've learned.
- Understand how my interests and thinking evolve over time.
- Use AI to discover connections and gain new perspectives.
- Build a personal knowledge base that becomes more valuable over time.

This is primarily a personal project that I genuinely intend to use. It does not need to be designed around monetization or mass-market appeal.

The emphasis is on usefulness, curiosity, aesthetics and a genuinely enjoyable experience.

## 3. Product identity and atmosphere

Mind Palace should have a distinctive, immersive visual identity.

The experience should feel:

- Intelligent and thoughtful.
- Beautiful and atmospheric.
- Futuristic, but not excessively technical.
- Calm, elegant and slightly mysterious.
- Personal, private and inviting to explore.

The main visual direction is a dark, cinematic interface with:

- Deep midnight navy backgrounds.
- Indigo, violet and subtle cyan accents.
- Soft glowing nodes and connecting lines.
- Subtle gradients and ambient lighting.
- Refined typography.
- Smooth transitions and thoughtful animations.
- Clear layouts that balance visual immersion with readability.

Avoid making it look like a generic admin dashboard, a typical AI chatbot or a corporate productivity application.

The interface should feel like a digital space of its own.

## 4. The signature experience: Knowledge Graph

The knowledge graph is the visual centerpiece of Mind Palace.

Imagine entering a dark, immersive space filled with interconnected nodes representing your knowledge.

Each node represents something you've saved:

- A note.
- An idea.
- An article.
- A document.
- A concept.
- A subject or collection.

Connections represent relationships between these things.

The graph should allow me to:

- Explore and navigate my knowledge visually.
- Zoom, pan and select individual nodes.
- Discover related ideas.
- Expand outward from a selected memory.
- Search for specific concepts.
- Filter by category, collection, date or content type.
- See how different subjects connect.
- Open a memory directly from its node.

The graph must be genuinely useful and intuitive, not simply decorative.

I want the experience of discovering a connection between two seemingly unrelated ideas to feel exciting.

## 5. Main product areas

- **Explore:** the immersive knowledge graph and the primary entry point into the Palace.
- **Memories:** a library of notes, ideas, articles, bookmarks and documents, with search, editing and organization.
- **Rooms:** collections of knowledge grouped around subjects such as software engineering, psychology, personal finance, science or any other personal interest.
- **Guide:** an AI assistant that understands my saved knowledge and can answer questions using it as context.
- **Insights:** a space for discovering related ideas, recurring themes, potential contradictions and unexpected connections.
- **Timeline:** a chronological view of how my knowledge grows and how my interests and thinking change.

These areas should feel like parts of one coherent product rather than disconnected tools.

## 6. AI: The Guide

AI should be an integral part of Mind Palace, not just a chatbot added to the interface.

The AI Guide should help me understand and explore my own knowledge.

Examples of questions I might ask:

- What have I learned about distributed systems?
- How do my notes about psychology connect with my notes about software engineering?
- What recurring themes appear in my saved knowledge?
- What did I previously think about this subject?
- Which saved articles discuss this idea?
- Find connections between these two topics.
- Summarize everything I've collected about a particular subject.

AI should also help organize and enrich the knowledge base by suggesting summaries, tags, relationships and insights.

Crucially:

- Answers should be grounded in my saved information.
- Sources should be visible and clickable.
- AI-generated connections should initially be suggestions.
- AI must distinguish evidence from interpretation.
- It should admit when my knowledge base does not contain an answer.
- It should never silently modify my personal knowledge.

The AI should feel like a knowledgeable guide helping me navigate my own mind.

## 7. Privacy and ownership

Mind Palace is private by default. My knowledge belongs to me.

The product should prioritize:

- Private personal spaces.
- Explicit control over what gets shared.
- Optional sharing of selected memories or collections.
- Revocable access.
- Clear transparency about external AI processing.

Sharing should always be an intentional choice, never the default.

## 8. Technology context

- **Backend:** NestJS
- **ORM:** Drizzle ([ADR-0006](../adr/0006-drizzle-orm.md)). This replaced the originally intended Prisma.
- **Database:** PostgreSQL with pgvector ([ADR-0001](../adr/0001-postgresql-with-pgvector.md)). This replaced the originally intended MySQL.
- **Frontend:** Next.js
- **Styling:** Tailwind CSS
- **Infrastructure:** Docker and Nginx
- **AI:** Claude API. An embedding provider is added in phase 3, local first ([ADR-0004](../adr/0004-replaceable-embedding-provider.md)).

These are context for planning, not implementation prescriptions. See [architecture/overview.md](../architecture/overview.md).

## 9. Product philosophy

1. **Knowledge should be connected.** Information becomes more valuable when relationships between ideas are visible.
2. **Exploration should feel natural.** Discovering and navigating knowledge should be enjoyable.
3. **AI should enhance understanding.** It should help uncover meaning, not generate noise.
4. **The user stays in control.** Personal knowledge should never be changed or shared without permission.
5. **Beauty and usability belong together.** The experience should be visually impressive while remaining practical for everyday use.
6. **Start useful, then become intelligent.** The basic knowledge-management experience must be valuable even without AI.

## 10. Overall vision

I want Mind Palace to become a personal digital universe that grows alongside me.

A place where I can put my thoughts, preserve what I learn, connect ideas across different subjects, revisit old thinking and discover new perspectives.

It should feel less like a database of notes and more like an extension of my own memory.

**Capture. Connect. Explore. Understand. Grow.**

*Your mind, made visible.*
