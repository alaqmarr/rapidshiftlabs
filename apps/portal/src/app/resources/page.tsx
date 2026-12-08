import React from "react";
import type { Metadata } from "next";
import { ResourcesView } from "@/features/resources/resources-view";

export const metadata: Metadata = {
  title: "Engineering Resources & Master Runbooks | RapidShift Labs",
  description:
    "Operational runbooks, drop-in embed walkthroughs, API guides, and system manuals for RapidShift Control Panel administrators and clients.",
};

export default function ResourcesPage() {
  return <ResourcesView />;
}
