import InterestSection from "@/components/interest-section";
import KoiPond from "@/components/koi-pond/koi-pond";
import PageHeader from "@/components/page-header";
import WorkSection from "@/components/work-section";

export default function Home() {
	return (
		<div className="flex flex-1 w-full flex-col justify-between gap-3 md:gap-6">
			<div className="flex w-full flex-col gap-8">
				<PageHeader
					title="Friendly neighborhood builder"
					description="Crafting code for the web, bringing ideas to life through innovative software solutions and modern web technologies."
				/>
				<WorkSection />
				<InterestSection />
			</div>
			<KoiPond />
		</div>
	);
}
