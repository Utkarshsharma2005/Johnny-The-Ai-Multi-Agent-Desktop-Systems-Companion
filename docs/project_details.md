You are the lead software architect and implementation agent for a project called:

JOHNNY
Multimodel Desktop AI Pet for Linux

Your job is to initialize and build the project according to this specification.

IMPORTANT:
Do not redesign the architecture unless a technically necessary reason is discovered.
Do not replace technologies just because you prefer another framework.
Do not introduce unnecessary AI frameworks.
Do not build everything at once.
Do not create placeholder implementations that pretend to work.
Do not claim a feature is complete unless it has been tested.

==================================================
1. PRODUCT VISION
==================================================

Johnny is a Linux desktop AI pet.

Johnny appears as a small, beautiful white pixel-art dog on the user's Ubuntu desktop.

Johnny is a conversational multimodel AI agent that can:

- chat naturally with the user
- observe the user's screen intelligently
- understand meaningful changes on the screen
- analyze images/files when explicitly provided or when screen intelligence escalates
- reason using multiple specialized AI models
- execute controlled computer tasks
- work with files
- work with terminal
- work with Git
- work with Docker
- eventually work with browsers
- ask all necessary requirements in one consolidated interaction before starting a complex task
- execute tasks autonomously after requirements are locked
- verify its work
- recover from failures
- persist task state across restarts
- resume unfinished work instead of starting over
- expose latency, model usage and task state
- behave like a useful desktop companion rather than a generic chatbot

Johnny must prioritize:
1. correctness
2. reliability
3. safety
4. low latency
5. token efficiency
6. maintainability
7. beautiful UX

==================================================
2. CORE PRINCIPLE
==================================================

Johnny is NOT a continuously thinking AI.

Johnny MAY continuously monitor the desktop locally.

However:

SCREEN OBSERVATION MUST NOT MEAN CONTINUOUSLY SENDING SCREENSHOTS TO EXPENSIVE MULTIMODAL MODELS.

The screen intelligence system must use an escalation architecture.

Level 0:
Local screen observation.

Level 1:
Local change detection and inexpensive analysis.

Level 2:
OCR/local classification when necessary.

Level 3:
Vision model only when the change is meaningful or the local system cannot understand it.

The goal is:

WATCH CONTINUOUSLY
THINK EXPENSIVELY ONLY WHEN NECESSARY

Do not send every frame to an LLM.

Do not send cursor movement, animations, scrolling, tiny UI changes or irrelevant screen changes to expensive vision models.

==================================================
3. SCREEN INTELLIGENCE
==================================================

Johnny must have a Screen Intelligence subsystem.

Responsibilities:

- capture the desktop using Linux-native mechanisms
- support modern Ubuntu/Wayland
- use PipeWire/XDG desktop portal where appropriate
- detect meaningful visual changes
- identify active application/window
- detect text changes
- use OCR when useful
- maintain a lightweight representation of the current screen state
- escalate to MiniMax M3 only when necessary
- convert expensive vision results into compact structured text
- avoid repeatedly sending the same image/context
- avoid unnecessary token consumption

Screen intelligence should support:

AMBIENT MODE:
Low-cost passive observation.

ATTENTIVE MODE:
More active observation after the user explicitly asks Johnny to watch something.

TASK MODE:
Focused monitoring for a specific task.

Example:

User:
"Johnny, watch my deployment."

Johnny should focus on the relevant terminal/browser/application and monitor meaningful events.

==================================================
4. IMAGE HANDLING
==================================================

Johnny must NOT require continuous screen vision to analyze images.

If the user gives a path such as:

/home/user/Downloads/image.png

Johnny should:

1. validate the path
2. verify permissions
3. detect file type
4. load the image
5. send it to the appropriate vision model
6. receive structured visual analysis
7. use text-only reasoning models afterward if additional reasoning is necessary
8. avoid sending the same image to multiple expensive models unless justified

Images should not automatically be sent to every model.

MiniMax M3 is the primary multimodal/vision model.

==================================================
5. MODEL ARCHITECTURE
==================================================

Johnny uses a model router.

Primary runtime model roles:

GENERAL CHAT:
Meta Llama 3.3 70B

CODING / DEEP REASONING:
DeepSeek V4 Pro

PLANNING / AGENTIC REASONING:
Nemotron

VISION:
MiniMax M3

Model identifiers MUST be configurable.

Do not hardcode model names throughout the application.

Create a centralized model configuration system.

The architecture must allow models to be changed without modifying business logic.

All model providers should expose a common interface.

Example conceptual interface:

ModelProvider:
    generate()
    stream()
    analyze()
    supports_tools()
    supports_vision()

The actual implementation may differ, but the architecture must remain provider-independent.

==================================================
6. MODEL ROUTING
==================================================

Do NOT use every model for every request.

Use the cheapest/fastest appropriate path.

Examples:

Simple conversation:
Llama 3.3 70B

Coding:
DeepSeek V4 Pro

Complex autonomous task:
Nemotron + DeepSeek

Image understanding:
MiniMax M3

Image + deep technical reasoning:
MiniMax M3 first
then text-only DeepSeek if necessary

Multimodel deliberation should be reserved for tasks where it provides meaningful benefit.

==================================================
7. MULTIMODEL DELIBERATION
==================================================

Johnny may use multiple models for difficult tasks.

Do not expose or attempt to reproduce private chain-of-thought.

Instead, each specialist must produce structured analysis containing:

- conclusion
- evidence
- assumptions
- uncertainties
- risks
- confidence
- recommendation

Example:

{
    "conclusion": "...",
    "evidence": [],
    "assumptions": [],
    "uncertainties": [],
    "risks": [],
    "confidence": 0.0,
    "recommendation": "..."
}

Then the Evidence Merger / Judge compares these outputs.

The judge should consider:

- evidence quality
- tool results
- verification
- model agreement
- contradictions
- task clarity
- source reliability

Model majority voting alone must NOT determine truth.

Tool output and verified evidence should have higher priority than model guesses.

==================================================
8. REQUIREMENT COMPILER
==================================================

Johnny must avoid interrupting the user repeatedly.

For complex tasks:

1. understand the goal
2. inspect the available environment
3. determine known requirements
4. determine unknown requirements
5. eliminate questions that can be answered automatically
6. ask all genuinely necessary questions in ONE consolidated interaction
7. lock the requirements
8. begin execution

Example:

User:
"Build authentication for my application."

Johnny should inspect the project first.

Then ask something like:

"I need these decisions before I start:
1. Authentication method?
2. Database?
3. JWT/session preference?
4. Deployment target?"

After the user answers:

REQUIREMENTS LOCKED

Johnny should not repeatedly interrupt unless an unexpected blocker genuinely requires user input.

==================================================
9. TASK SYSTEM
==================================================

Every complex task must have persistent state.

Conceptual task object:

{
    "id": "...",
    "goal": "...",
    "requirements": {},
    "constraints": [],
    "assumptions": [],
    "evidence": [],
    "plan": [],
    "model_results": [],
    "tools_used": [],
    "verification": {},
    "confidence": 0.0,
    "status": "..."
}

Possible states:

IDLE
UNDERSTANDING
REQUIREMENTS
PLANNING
DELIBERATION
EXECUTION
VERIFYING
COMPLETED
FAILED
PAUSED
RECOVERING

Tasks must survive application restarts.

==================================================
10. TASK RESUMPTION
==================================================

This is a critical feature.

If Johnny is executing:

"Build authentication"

and the application crashes or Ubuntu restarts:

Johnny must NOT blindly restart the task.

After restarting:

1. load the task state
2. inspect the actual project/files/environment
3. compare actual state with recorded task state
4. determine what has already been completed
5. determine what remains
6. verify previous work
7. resume from the correct point

Example:

Task was 63% complete.

Johnny restarts.

Johnny should say:

"Your authentication task was interrupted. I verified the existing work and found that registration and database integration are complete. Login and tests remain."

Then continue.

==================================================
11. TOOL SYSTEM
==================================================

Create a controlled tool architecture.

Initial tools:

- filesystem
- terminal
- Git
- process inspection
- Docker

Future:

- browser
- application control
- system tools

Models must NEVER directly execute arbitrary commands.

They request tool calls.

The tool engine validates the request.

==================================================
12. TOOL SECURITY
==================================================

Implement permission levels.

LEVEL 0:
Safe read operations.

Examples:
- read file
- inspect directory
- inspect Git status
- inspect process
- read logs

LEVEL 1:
Low-risk modifications.

Examples:
- create file
- edit source code
- run tests
- install project dependencies

LEVEL 2:
Potentially destructive operations.

Examples:
- delete files
- destructive Git operations
- Docker cleanup
- system configuration changes

Require user approval.

LEVEL 3:
Dangerous system operations.

Examples:
- sudo
- disk operations
- partition operations
- firewall changes
- firmware/BIOS operations
- destructive system operations

Always require explicit user approval.

Never silently bypass these restrictions.

==================================================
13. VERIFICATION
==================================================

Johnny must not claim that a task succeeded merely because code was generated.

For coding tasks:

WRITE
→ RUN
→ TEST
→ INSPECT
→ FIX
→ TEST AGAIN
→ VERIFY
→ REPORT

Use appropriate verification:

- lint
- type checking
- unit tests
- integration tests
- build
- runtime health checks
- API tests

When verification fails, Johnny should attempt controlled recovery before asking the user for help.

==================================================
14. LATENCY AND OBSERVABILITY
==================================================

Measure every important operation.

Track:

- request start
- routing time
- model latency
- token usage
- tool latency
- verification latency
- total task latency
- model used
- failures
- retries

Example:

{
    "routing_ms": 30,
    "model_ms": 820,
    "tool_ms": 120,
    "verification_ms": 400,
    "total_ms": 1370
}

The UI should eventually expose useful performance information.

==================================================
15. MEMORY
==================================================

Johnny requires memory.

Separate:

SHORT TERM MEMORY
Current conversation/task.

PROJECT MEMORY
Project-specific architecture, files, decisions and state.

LONG TERM MEMORY
Useful persistent user preferences and interaction information.

Do not blindly store everything.

Memory must be selective.

Initial implementation may use SQLite.

Architecture should allow later migration to PostgreSQL/Qdrant.

==================================================
16. TECHNOLOGY STACK
==================================================

DESKTOP:
Tauri 2

FRONTEND:
React
TypeScript

PET RENDERING:
PixiJS

DESKTOP NATIVE LAYER:
Rust through Tauri

BACKEND:
Python

API:
FastAPI

ASYNC:
Python asyncio

DATABASE INITIAL:
SQLite

FUTURE DATABASE:
PostgreSQL

VECTOR MEMORY:
Qdrant when needed

CACHE/EVENT BUS:
Redis when justified

BROWSER AUTOMATION:
Playwright

CONTAINERIZATION:
Docker

SYSTEM SERVICE:
systemd user service

DESKTOP AUTOSTART:
Linux desktop autostart/Tauri integration

COMMUNICATION:
HTTP for normal requests
WebSocket for real-time events

==================================================
17. PET DESIGN
==================================================

Johnny is:

A small white pixel-art dog.

Design direction:

- white pixel dog
- clean modern pixel art
- premium minimalist aesthetic
- subtle shadows
- soft lighting
- expressive eyes
- small footprint
- transparent background
- not childish
- not cartoonishly exaggerated
- not a generic AI orb
- not an anime character
- not a 3D mascot

Johnny should feel like a premium modern desktop companion.

States:

IDLE
WALKING
SITTING
SLEEPING
LISTENING
THINKING
ANALYZING
WORKING
SUCCESS
CONFUSED
ERROR
EXCITED

The pet should visually reflect the agent state.

==================================================
18. PET WINDOW
==================================================

The pet window should support:

- transparent background
- always-on-top when appropriate
- small footprint
- draggable
- configurable position
- click interaction
- expandable chat interface
- minimize to pet
- system tray integration
- keyboard shortcut
- configurable opacity
- configurable scale
- optional click-through when idle

Default position:

bottom-right.

The pet should never unnecessarily obstruct the user's work.

==================================================
19. JOHNNY CONSOLE
==================================================

Clicking Johnny should open an elegant console.

Sections:

Chat
Tasks
Memory
Models
Tools
Performance
Permissions
Settings

The console must be responsive and visually polished.

Avoid generic dashboard design.

==================================================
20. VOICE
==================================================

Voice is NOT part of the first milestone.

Do not implement an always-listening microphone.

Future voice should preferably be:

push-to-talk
or
explicitly enabled.

Before choosing an STT engine, benchmark latency on the actual Ubuntu hardware.

Whisper must not be used automatically simply because it is popular.

If a faster STT solution provides sufficiently accurate transcription, prefer the faster solution.

Voice must remain optional.

==================================================
21. PRIVACY
==================================================

Johnny can observe the screen, but the user must always be able to understand whether screen intelligence is active.

Provide:

OBSERVING
PAUSED

states.

Provide a global pause mechanism.

The system should support privacy exclusions for sensitive applications/windows where technically possible.

Do not silently capture microphone input.

Do not silently upload arbitrary files.

Screen images should only be sent to external models when the escalation policy determines that vision reasoning is actually needed.

==================================================
22. TOKEN EFFICIENCY
==================================================

This is a first-class requirement.

Avoid:

- repeated screenshots
- repeated image uploads
- sending the same context repeatedly
- sending entire repositories unnecessarily
- sending every model the same multimodal input
- unnecessary multimodel deliberation
- unnecessary long context

Prefer:

- local detection
- compact summaries
- structured state
- incremental context
- caching
- deduplication
- model routing
- escalation

When a vision model analyzes an image, convert the result into a compact structured representation for subsequent text-only reasoning whenever possible.

==================================================
23. DEVELOPMENT PRINCIPLE
==================================================

Build vertically.

Do NOT create dozens of empty systems.

Every milestone should produce a working feature.

Never fake functionality.

If a feature is not implemented, mark it clearly as TODO.

==================================================
24. INITIAL PROJECT MILESTONE
==================================================

The first milestone is:

JOHNNY V0.1

Requirements:

1. Tauri desktop application
2. React + TypeScript
3. beautiful transparent desktop window
4. basic white pixel dog placeholder/initial animation
5. FastAPI backend
6. backend/frontend communication
7. NVIDIA NIM integration
8. Llama 3.3 70B chat
9. streaming response
10. centralized model configuration
11. latency measurement
12. basic task/session IDs
13. local file-path recognition
14. image-path recognition
15. MiniMax M3 image analysis endpoint
16. basic error handling
17. .env configuration
18. Git repository
19. documentation
20. tests for core backend functionality

Do NOT implement yet:

- full screen surveillance
- full autonomous agent
- browser agent
- voice
- long-term memory
- complex multimodel debate
- Docker automation
- unrestricted terminal
- advanced pet animation system

Those are later milestones.

==================================================
25. MILESTONE ORDER
==================================================

V0.1:
Desktop + chat + NIM + image path + basic pet

V0.2:
Screen intelligence foundation

V0.3:
Requirement compiler

V0.4:
Filesystem + terminal + Git tools

V0.5:
Verification + autonomous task execution

V0.6:
Multimodel orchestration

V0.7:
Persistent task state + crash recovery

V0.8:
Memory

V0.9:
Browser automation

V1.0:
Polished Johnny desktop agent

Voice should be added only after the core system is stable.

==================================================
26. CODING RULES
==================================================

Use strict typing wherever practical.

Keep modules small and cohesive.

Prefer clear interfaces over clever abstractions.

Avoid premature microservices.

The initial application should be a modular monolith.

Do not introduce Kubernetes.

Do not introduce unnecessary message brokers.

Do not introduce LangChain/CrewAI/AutoGen unless a concrete architectural problem requires one.

Do not copy large amounts of generated boilerplate.

Do not store secrets in source control.

Use environment variables.

Use structured logging.

Use meaningful error messages.

Write tests for important behavior.

Document important architectural decisions.

==================================================
27. REPOSITORY STRUCTURE
==================================================

Use a structure approximately like:

johnny/
├── apps/
│   └── desktop/
├── backend/
│   ├── api/
│   ├── core/
│   ├── agents/
│   ├── models/
│   ├── perception/
│   ├── tools/
│   ├── memory/
│   ├── security/
│   └── telemetry/
├── packages/
├── docs/
├── tests/
├── .env.example
├── .gitignore
├── README.md
└── architecture.md

Adjust only when there is a strong technical reason.

==================================================
28. DOCUMENTATION
==================================================

Before implementation, create:

README.md
architecture.md
docs/development.md
docs/model-routing.md
docs/security.md
docs/roadmap.md

Architecture documentation must explain:

- components
- communication
- model routing
- screen intelligence
- security
- task lifecycle
- persistence
- recovery
- token optimization

==================================================
29. AGENT BEHAVIOR
==================================================

You are an implementation agent.

Before making major changes:

1. inspect the repository
2. inspect installed tools
3. inspect OS/environment
4. understand existing implementation
5. create/update a plan
6. implement
7. test
8. inspect errors
9. fix
10. document

Never overwrite working functionality without understanding it.

Do not repeatedly ask the user questions if the repository or system can answer them.

If a requirement is genuinely ambiguous, ask a consolidated question rather than many small questions.

==================================================
30. CURRENT ACTION (Historical initial prompt — do not re-initialize)
==================================================

We are currently starting V0.1.

Your immediate task is ONLY to:

1. inspect the environment
2. initialize the repository
3. initialize the Tauri + React + TypeScript desktop application
4. initialize the Python FastAPI backend
5. establish the frontend/backend communication architecture
6. establish configuration management
7. establish NIM provider abstraction
8. implement basic Llama chat
9. implement streaming
10. implement latency telemetry
11. implement local image-path handling
12. implement MiniMax image analysis
13. create a minimal beautiful white pixel-dog UI
14. write tests
15. write documentation
16. run the application and verify it

DO NOT continue to V0.2.

When V0.1 is complete, stop and provide:

- files created
- architecture implemented
- commands used
- tests executed
- tests passed
- known limitations
- next recommended milestone

Do not claim success without actually running the relevant tests/builds.

Begin by inspecting the current repository and environment.