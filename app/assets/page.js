"use client";

import { Suspense, useEffect } from "react";

// Partials
import IconView from "./partials/IconView";
import BannerView from "./partials/BannerView";
import MoodsView from "./partials/MoodsView";
import XmasIconView from "./partials/XmasIconView";

// Hooks
import useQuery from "@/hooks/useQuery";

// Renders the app icon and README images; captured by scripts/render-assets.mjs
const VIEWS = { icon: IconView, iconXmas: XmasIconView, banner: BannerView, moods: MoodsView };

const AssetsView = () => {
  const { view } = useQuery();
  const View = VIEWS[view];

  useEffect(() => {
    // load the pixel font explicitly; fonts.ready alone can resolve before the faces are requested
    Promise.all([document.fonts.load("12px Silkscreen"), document.fonts.load("700 12px Silkscreen")])
      .then(() => document.fonts.ready)
      .then(() => requestAnimationFrame(() => requestAnimationFrame(() => (window.assetsReady = true))));
  }, []);

  if (!View) return null;
  return <View />;
};

const AssetsPage = () => (
  <Suspense>
    <AssetsView />
  </Suspense>
);

export default AssetsPage;
