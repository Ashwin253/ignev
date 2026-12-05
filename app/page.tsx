import dynamic from "next/dynamic";
import HomeDataLoader, { HomeHeroSection, HomeLowerGate, HomeNewsSection, HomeStatsSection, HomeUpcomingSections, HomeVehicleSections } from "./components/home/HomeDataLoader";

const ServicesOrbit = dynamic(() => import("./components/home/ServicesOrbit"));
const HowItWorks = dynamic(() => import("./components/home/HomeExtras").then((m) => ({ default: m.HowItWorks })));
const HomeFaq = dynamic(() => import("./components/home/HomeExtras").then((m) => ({ default: m.HomeFaq })));
const SavingsTeaser = dynamic(() => import("./components/home/HomeInteractive").then((m) => ({ default: m.SavingsTeaser })));
const BrandMarquee = dynamic(() => import("./components/home/HomeStatic").then((m) => ({ default: m.BrandMarquee })));
const ToolsGrid = dynamic(() => import("./components/home/HomeStatic").then((m) => ({ default: m.ToolsGrid })));
const WhySection = dynamic(() => import("./components/home/HomeStatic").then((m) => ({ default: m.WhySection })));

export default function Home() {
  return (
    <>
      <HomeDataLoader>
        <HomeHeroSection />
        <HomeVehicleSections />
        <HomeLowerGate>
          <HomeUpcomingSections />
          <BrandMarquee />
          <SavingsTeaser />
          <WhySection />
          <HomeStatsSection />
          <ServicesOrbit />
          <HowItWorks />
          <HomeNewsSection />
          <ToolsGrid />
          <HomeFaq />
        </HomeLowerGate>
      </HomeDataLoader>
    </>
  );
}
