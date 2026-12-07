I think we should simplify the architecture further. The previous specification risks encouraging Codex to build a generic template engine, when what we actually want is a small collection of **handcrafted, interchangeable designs that consume the same structured content**.

The distinction is important:

- **Content is standardized.**
- **Templates are handcrafted.**
- **Customization is intentionally limited.**
- **The application connects them together.**

We don't need every template to define an entirely different set of content fields. Having a shared content schema makes it much easier to switch templates without losing information or having to re-enter content.

Here is a more focused, implementation-oriented prompt for Codex.

# Project Brief: A Small, Git-Based Publishing Studio

Let's start a new repository for a lightweight, open-source, client-side-first Instagram publishing studio for our cooperative.

## 1. Project philosophy

We are a small team of four people. Most current and future members will not know how to code, use Git, or have GitHub accounts.

We want a small, custom-made tool that allows us to collectively create, edit, publish, and archive social media content using a handcrafted visual design system.

We are not building Canva, a general-purpose design editor, an enterprise CMS, or a commercial SaaS platform.

The project should prioritize:

- Simplicity over flexibility for its own sake.
- Human-readable and maintainable code.
- Fast rendering and responsive interaction.
- Minimal dependencies.
- Native web technologies wherever practical.
- Client-side processing.
- Git-based content storage without a conventional database.
- Handcrafted, programmable design templates.
- Easy customization through CSS and JavaScript.
- Open-source distribution and self-hosting.
- No AI dependencies.

Assume that this application will be maintained by a small group of designers and creative technologists, not a dedicated software engineering team.

The architecture should reflect the actual scale of the organization.

## 2. Code quality and architectural constraints

This is particularly important.

The codebase should remain small enough that a human developer can understand its overall structure without extensive documentation.

A lightweight frontend framework is acceptable if it genuinely simplifies the application. However, do not introduce frameworks, libraries, architectural patterns, or abstractions simply because they are considered industry standards.

Prefer:

- Ordinary HTML, CSS, and JavaScript or lightweight TypeScript.
- Small, clearly named functions.
- Straightforward component structures.
- Explicit data flow.
- Native browser APIs.
- Simple file and folder conventions.
- Minimal application-wide state.

Avoid:

- Deeply nested abstractions.
- Large state management systems.
- Excessive custom hooks or wrapper functions.
- Complicated plugin registration systems.
- Generic engines for hypothetical future requirements.
- Excessive configuration files.
- Microservices.
- Multiple competing rendering frameworks.
- Large dependencies that are only used for minor features.
- Unnecessary design patterns.
- Premature optimization for large-scale usage.

Only introduce dependencies when they solve an actual problem.

Load specialized libraries such as p5.js or video encoders only when needed.

Do not make the code significantly more complicated just to reduce the number of lines of code.

Human readability is more important than cleverness.

## 3. Authentication

Members should log in using their Google accounts.

Inspect the existing Protocol\* implementation to determine whether its Google authentication and membership verification can be reused.

The publishing studio should otherwise remain independent from Protocol\*. Do not integrate its projects, governance system, content, or internal data.

Ordinary members should not need GitHub accounts.

All authorized team members can initially have equal permissions.

We do not need complex roles, approval workflows, or real-time collaboration.

Basic revision checking is sufficient to prevent accidental overwrites.

## 4. Content and design should be separate

The most important architectural principle is to separate publication content from its visual presentation.

A publication should use a shared, predictable content schema.

Typical content fields could include:

- Internal publication title.
- Headline.
- Subtitle.
- Body text.
- Credits.
- Images and videos.
- Ordered carousel slides.
- Caption.
- Accessibility descriptions.
- Selected template.
- Limited visual settings.
- Publication history.

Not every template needs to display every field.

However, switching between templates should preserve all existing content.

The user should be able to select a different design and immediately see the same content rendered through that template.

Do not create a completely different content schema for each template unless absolutely necessary.

Do not store the same text or media separately for different templates.

## 5. Handcrafted templates

All templates are designed, written, and maintained manually in code by developers or designers.

Templates are added through Git.

We do not need:

- A visual template builder.
- A template marketplace.
- Runtime installation of third-party templates.
- User-uploaded executable code.
- A proprietary template language.
- A generic layout engine.
- An elaborate plugin SDK.

A template should essentially be a small component or rendering function that receives publication content and renders it according to its own design rules.

Most templates should be written using ordinary HTML and CSS.

However, individual templates should also be able to use p5.js, SVG, Canvas, or other creative coding techniques when needed.

Keep each template's code easy to locate, read, and modify.

It should be possible for a designer familiar with HTML, CSS, or p5.js to create a new template without learning the entire application architecture.

Use a small, explicit template interface and a simple registry or import convention.

## 6. Limited design customization

The application is not a freeform design editor.

The templates themselves determine composition, typography, spacing, alignment, and layout.

Team members should primarily edit content rather than design.

Allow only a small number of intentional visual adjustments, such as:

- Selecting a predefined color palette.
- Changing a background color.
- Selecting a predefined font.
- Adjusting font size within reasonable limits.
- Changing image crop or focal point.
- Adjusting a generative random seed.
- Adjusting animation speed or duration.

Individual templates can expose a few additional controls when genuinely useful.

Do not expose every CSS property to the user.

Do not implement drag-and-drop positioning, arbitrary layers, manual resizing of text boxes, or unrestricted layout customization.

The visual design system should remain coherent because composition decisions are made by template designers, not through the editing interface.

## 7. Template switching

Switching between templates should be immediate and non-destructive.

All templates should receive the same underlying publication content.

When switching templates:

- Preserve text and media.
- Preserve the order of slides.
- Preserve captions and accessibility descriptions.
- Preserve compatible visual settings.
- Use sensible defaults for unsupported visual settings.
- Never delete content simply because the new template does not display it.

Template-specific settings may be remembered separately so that users can switch back without losing their previous adjustments.

Keep the implementation simple.

The experience should feel more like changing a theme than rebuilding a design.

## 8. Carousels and stories

Each publication can contain a single slide or multiple ordered carousel slides.

A carousel uses one consistent template for all its slides.

Templates may define a few internal slide variations, such as a cover slide, text slide, image slide, or closing slide, but all slides should remain part of the same visual system.

Members should be able to add, remove, duplicate, and reorder slides.

Stories should be generated automatically from feed publications.

Each template should define how its composition adapts to feed and story dimensions.

Do not simply stretch the feed image to fit the story format.

Reuse the same content and assets, adjusting the composition through CSS or rendering logic.

By default, generate one story for each feed slide. Templates may optionally define another sensible behavior.

The user should not need to separately recreate every story.

Start with:

- Feed: 1080 × 1350.
- Story: 1080 × 1920.

Support other dimensions only when needed.

## 9. Imported designs

Provide a simple media-only template.

Members should be able to upload finished designs created in Figma, Adobe software, p5.js, or elsewhere.

These designs may be images or videos.

They should use the same publication, caption, carousel, export, and archive workflows as generated designs.

Support basic image fit, cropping, background color, and automatic story adaptation.

Do not attempt to reconstruct editable layers or analyze imported designs.

## 10. Rendering and animation

Support both static and animated designs from the beginning.

The application should support:

- Ordinary HTML/CSS compositions.
- CSS animations.
- SVG graphics.
- p5.js sketches.
- Generative motion graphics.
- Uploaded images and videos.

Do not require every template to use the same rendering technology.

However, provide a small common interface for previewing and exporting compositions.

Animated templates should be able to receive an explicit time or frame number.

Where possible, animations should render deterministically so that previewing, seeking, and exporting produce consistent results.

For p5.js templates, allow developers to control random seeds and rendering time.

For CSS animations, establish a reliable way to render at specific animation times.

The renderer should support:

- Live preview.
- Static image export.
- Poster frame export.
- Frame-based video export.

Start with short, silent animations.

Do not build a general-purpose animation or video editor.

Prefer browser-native APIs and lightweight libraries for video encoding.

Use JPEG and compatible H.264 MP4 as the primary publication-ready formats. WebP and WebM may be used internally or as optional exports.

Do not assume that capturing arbitrary HTML/CSS or encoding MP4 is automatically supported in every browser. Test the actual export pipeline early.

If browser limitations require a restricted set of supported CSS properties, document those limitations rather than creating a complicated rendering system.

## 11. Client-side media processing

Process uploaded media in the browser whenever possible.

Support:

- Batch image uploads.
- Automatic resizing.
- Image compression and format conversion.
- Basic video compression and conversion.
- Thumbnail generation.
- Image cropping and positioning.
- Removal of unnecessary metadata.
- Configurable export quality.
- File-size previews.
- Duplicate asset detection where practical.

Optimize source media before uploading it to GitHub.

Do not preserve unnecessarily large original files by default.

Maintain sufficient resolution for feed and story compositions.

Do not repeatedly compress the same optimized asset.

Use native browser capabilities first. Add specialized libraries only when required.

Heavy media processing libraries should not be included in the initial application bundle.

Keep the interface responsive during media processing.

## 12. Git-based storage

Use two repositories:

- A public application repository containing the application, templates, styles, documentation, and deployment configuration.
- A private content repository containing publications, optimized media, captions, exported files, and publishing history.

Git should be the source of truth for shared content.

Store structured data in JSON or Markdown and media as separate files.

Give each publication a stable identifier.

Use predictable file and folder structures.

Save related publication data and assets together in a Git commit.

Do not commit every individual editing action.

Unsaved drafts should be recoverable through local browser storage.

Do not require a full repository clone or application rebuild whenever someone edits a publication.

The application should load individual publications and media on demand.

Implement simple revision checking to prevent silent overwrites.

Avoid complicated Git branching and merging workflows for ordinary users.

All Git operations should remain invisible to team members.

## 13. Minimal backend

The application should remain client-side first.

Use a minimal serverless API for:

- Google identity verification.
- Membership authorization.
- Secure GitHub repository access.
- GitHub credential management.
- Eventually, Instagram API operations.

Prefer a scoped GitHub App for private repository access.

Never expose private repository credentials or Instagram access tokens to the browser.

Do not introduce a conventional database, persistent server, background worker infrastructure, or message queue unless a real requirement emerges.

Rendering and media processing should primarily happen on the user's device.

## 14. Interface

The interface should be extremely simple.

The primary screens are:

- Publication library.
- Publication editor.
- Published archive.
- Basic account information.

The editor should contain:

- Template selector.
- Feed and story previews.
- Shared content fields.
- Slide controls.
- Image and video uploads.
- A small number of visual settings.
- Caption editor.
- Save and export actions.

Prioritize desktop editing.

Mobile devices should support browsing, reviewing, and downloading content.

Full mobile editing is not required.

The final visual identity of the application will be designed later.

For now, use simple semantic HTML and a minimal, clearly organized stylesheet.

Make it easy to restyle the entire application without changing its behavior.

## 15. Publishing and archival

Initially, support manual publishing.

Members should be able to download:

- Individual images or videos.
- Complete carousels.
- Automatically generated stories.
- Publication packages with captions and metadata.

Members should be able to mark a specific exported revision as manually published.

Preserve an immutable publication snapshot containing:

- The exact media designated as published.
- Caption.
- Publication date.
- Template version.
- Source revision.
- Publishing member.
- Platform identifier, when available.

The editable source remains editable after publishing.

Future edits should never modify earlier published snapshots.

Eventually, integrate the Instagram API and support importing historical Instagram content.

Keep Instagram-specific functionality separate from the core application.

Instagram is a distribution channel. Our own repository should preserve our publication history independently of Instagram.

## 16. Open-source distribution

The application should be easy for another small collective or studio to fork, customize, and deploy.

Each organization runs its own instance.

Do not implement multi-tenancy.

Another organization should be able to configure:

- Google authentication.
- Authorized users.
- Its own private GitHub content repository.
- Its own design tokens and interface styles.
- Its own handcrafted templates.

Provide a simple example configuration and clear setup instructions.

Document how to create a template using HTML/CSS and how to integrate a p5.js sketch.

Keep organization-specific settings separate from the application logic.

## 17. Initial implementation

Before writing the application:

1. Inspect the existing Protocol\* authentication implementation.
2. Propose a minimal technology stack and explain why each major dependency is needed.
3. Propose a small repository structure.
4. Define a shared publication schema.
5. Define the smallest practical template interface.
6. Identify and test the technical limitations of HTML/CSS, p5.js, image export, and video encoding.
7. Ask questions only when a decision materially affects the architecture.

The initial working version should include:

- Google authentication and authorized team access.
- Git-backed publication storage.
- Publication library and editor.
- Shared content schema.
- Non-destructive template switching.
- Carousel editing.
- Automatic story generation.
- One static HTML/CSS template.
- One animated HTML/CSS template.
- One animated p5.js template.
- One imported-media template.
- Client-side image optimization.
- Image and video export.
- Caption editing.
- Local draft recovery.
- Manual publishing snapshots.
- Basic deployment and template documentation.

Do not build the future Instagram API integration yet.

## Final instruction

Keep questioning whether a feature, dependency, component, or abstraction actually needs to exist.

If something can be implemented clearly with a small function, an ordinary CSS file, or a native browser API, prefer that approach.

Do not build a framework inside a framework.

Do not turn our small collection of handcrafted templates into a generic design platform.

The goal is a small piece of software that we can understand, collectively own, creatively extend, and comfortably maintain for many years.

## **How I envision the architecture**

Instead of having a complicated template engine, the architecture could be this straightforward.

### **Shared publication content**

Headline

Body text

Images & videos

Carousel slides

Caption

Visual settings

**Template A**

HTML/CSS

**Template B**

Animated CSS

**Template C**

p5.js

Same content, three handcrafted visual systems. Switching templates changes presentation, not content.

Each template supports both outputs

**Feed**

4:5

**Story**

9:16

## **Recommended technology stack**

I would give Codex these as preferences, not rigid requirements.

| Purpose           | Preferred approach                                                   |
| ----------------- | -------------------------------------------------------------------- |
| Build tooling     | Vite                                                                 |
| UI                | Svelte or vanilla JavaScript                                         |
| Language          | JavaScript with JSDoc, or lightweight TypeScript                     |
| Styling           | Plain CSS and CSS custom properties                                  |
| Application state | Native framework state                                               |
| Templates         | Ordinary components and rendering functions                          |
| Creative coding   | Lazy-loaded p5.js                                                    |
| Image processing  | Native Canvas API                                                    |
| Video encoding    | WebCodecs with a lightweight muxing/encoding library where supported |
| Draft recovery    | IndexedDB                                                            |
| Shared storage    | GitHub API                                                           |
| Backend           | Minimal serverless functions                                         |
| Database          | None                                                                 |

I would lean toward **Svelte + Vite + plain CSS**, assuming there is no existing framework worth reusing. Svelte's component structure would make it relatively straightforward to write templates that contain markup, logic, and styles in a readable file.

## **A deliberately simple folder structure**

```
publishing-studio/
├── src/
│   ├── App.svelte
│   ├── pages/
│   │   ├── Library.svelte
│   │   ├── Editor.svelte
│   │   └── Archive.svelte
│   ├── components/
│   │   ├── Preview.svelte
│   │   ├── Slides.svelte
│   │   └── Controls.svelte
│   ├── templates/
│   │   ├── index.js
│   │   ├── announcement/
│   │   │   ├── Template.svelte
│   │   │   └── style.css
│   │   ├── animated-poster/
│   │   │   ├── Template.svelte
│   │   │   └── sketch.js
│   │   └── media-only/
│   │       └── Template.svelte
│   ├── lib/
│   │   ├── storage.js
│   │   ├── drafts.js
│   │   ├── media.js
│   │   ├── export.js
│   │   └── publication.js
│   └── styles/
│       ├── global.css
│       └── tokens.css
├── api/
├── config.example.json
├── AGENTS.md
└── README.md
```

This is illustrative rather than a mandatory folder structure. Codex should adjust it if a simpler implementation is possible.

## **The template interface should be boring**

A template registry could initially be nothing more complicated than this:

```
export const templates = [
  {
    id: 'announcement',
    name: 'Announcement',
    load: () => import('./announcement/Template.svelte')
  },
  {
    id: 'animated-poster',
    name: 'Animated Poster',
    load: () => import('./animated-poster/Template.svelte')
  },
  {
    id: 'media-only',
    name: 'Imported Media',
    load: () => import('./media-only/Template.svelte')
  }
];
```

And each template receives a few shared inputs:

```
{
  content,
  slide,
  format,
  settings,
  time
}
```

That's enough to establish a convention without inventing an entire plugin architecture. Rendering and export may require a small additional interface, particularly for animations, but it should be driven by the actual implementation.

## **One additional instruction for Codex**

I would also ask Codex to create an `AGENTS.md` file in the repository. Unlike the initial project prompt, this file can communicate the project's ongoing development conventions to future coding agents.

# Development Principles

- Keep this project small, readable, and maintainable.
- We are building for a small cooperative, not an enterprise.
- Prefer native browser APIs and straightforward implementations.
- Avoid adding dependencies without a concrete reason.
- Do not introduce abstractions for hypothetical future requirements.
- Keep publication content separate from visual presentation.
- All templates are handcrafted and maintained in code.
- Templates should consume the same shared publication schema.
- Template switching must never destroy existing content.
- Keep user-facing design customization intentionally limited.
- Prefer plain CSS for visual customization.
- Load specialized rendering and media libraries only when needed.
- Keep Git operations invisible to ordinary users.
- Never expose private credentials to the browser.
- Preserve published snapshots independently from editable source content.
- Do not introduce a database without discussing why it is necessary.
- Do not add speculative features.
- Test the actual rendering and export workflow.
- Update documentation when architectural conventions change.
- When modifying existing code, prefer simplifying it over adding another abstraction.
- Write code for the humans who will maintain it after you.

The one technical area I would ask Codex to investigate particularly carefully is **browser-based export of HTML/CSS and p5.js animations**. Previewing a beautiful animation is relatively straightforward; reliably converting it to an MP4 while preserving typography, layout, timing, and image quality is substantially harder.

That deserves an early working prototype. Everything else should remain as simple as possible around it.