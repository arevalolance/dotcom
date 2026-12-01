"use client";

import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "./ui/accordion";

const workExperience = [
	{
		id: "item-1",
		position: "Software Engineer",
		company: "Cobi",
		period: "Today",
		description:
			"Building agentic data analysis frameworks and AI-powered recommendation systems.",
		technologies: ["Vite", "AI SDK", "Express", "TailwindCSS", "PostgreSQL"],
	},
	{
		id: "item-2",
		position: "Software Engineer",
		company: "HP Spring Studios",
		period: "2024–2025",
		description:
			"Built core foundations for multiple startups, developed responsive dashboards and complex multi-step forms, and improved agentic AI frameworks.",
		technologies: ["Nextjs", "AI SDK", "Vite", "Express", "TailwindCSS", "PostgreSQL"],
	},
	{
		id: "item-3",
		position: "Frontend Engineer",
		company: "Focus Global Inc",
		period: "2023–2024",
		description:
			"Developed and managed multiple e-commerce sites, redesigned key website components, and optimized mobile usability for premium lifestyle brands.",
		technologies: ["Nextjs", "Hono", "TailwindCSS"],
	},
];

export default function WorkSection() {
	return (
		<section className="flex w-full flex-col gap-3">
			<h2 className="text-sm text-muted-foreground">[Work]</h2>

			<Accordion
				type="single"
				collapsible
				className="w-full"
				defaultValue="item-1"
			>
				{workExperience.map((work) => (
					<AccordionItem key={work.id} value={work.id}>
						<AccordionTrigger className="rounded-none px-2 py-2 hover:bg-neon-green/25 hover:no-underline data-[state=open]:bg-neon-green/30 sm:py-1">
							<span className="grid flex-1 grid-cols-[1fr_auto] items-baseline gap-x-3 gap-y-0.5 sm:flex">
								<span>{work.company}</span>
								<span className="col-start-1 row-start-2 text-xs text-muted-foreground sm:text-sm">
									{work.position}
								</span>
								<span className="col-start-2 row-start-1 whitespace-nowrap text-xs text-muted-foreground sm:ml-auto">
									{work.period}
								</span>
							</span>
						</AccordionTrigger>
						<AccordionContent className="flex flex-col gap-4 text-balance px-1 py-2">
							{work.description && <p>{work.description}</p>}
							{work.technologies.length > 0 && (
								<div className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-muted-foreground">
									{work.technologies.map((tech) => (
										<span key={tech}>{tech}</span>
									))}
								</div>
							)}
						</AccordionContent>
					</AccordionItem>
				))}
			</Accordion>
			<p className="text-xs leading-relaxed text-muted-foreground [&_a]:underline [&_a]:decoration-border [&_a]:underline-offset-2 [&_a:hover]:text-foreground">
				Also worked with <a href="https://wrestlingiq.com">WrestlingIQ</a>,{" "}
				<a href="https://openfarming.earth">OpenFarming</a>, and{" "}
				<a href="https://getcohire.io">Cohire</a>.
			</p>
		</section>
	);
}
