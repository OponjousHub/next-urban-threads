import Hero from "@/components/single-home/hero";
import Categories from "@/components/single-home/categories";
import FeaturedProducts from "@/components/single-home/featured";
import FlashDeals from "@/components/single-home/flashDeals";
import Newsletter from "@/components/single-home/newsletter";

export default function SingleHomePage() {
  return (
    <>
      <Hero />
      <Categories />
      <FeaturedProducts />
      <FlashDeals />
      <Newsletter />
    </>
  );
}
