1
2
3
4
5
6
7
8
9
10
11
12
13
14
15
16
17
18
19
20
21
22
23
24
25
26
27
28
29
30
31
32
33
34
35
36
37
38
39
40
41
42
43
44
45
46
47
48
49
50
51
52
53
54
55
import { useEffect } from "react";
import { getCalApi } from "@calcom/embed-react";

/**
 * Mount once, preferably in src/routes/__root.tsx, so that booking
 * triggers on any route can open the same Cal.com popup.
 */
export function CalBookingSetup() {
    useEffect(() => {
        let mounted = true;

        void getCalApi({ namespace: "30min" })
            .then((cal) => {
                if (!mounted) return;
                cal("ui", {
                    theme: "light",
                    hideEventTypeDetails: false,
                    layout: "month_view",
                });
            })
            .catch((error: unknown) => {
                // If a blocker or the network prevents Cal.com from loading,
                // report the issue without crashing the rest of the website.
                console.error("Cal.com embed could not initialize:", error);
            });

        return () => {
            mounted = false;
        };
    }, []);

    return null;
}

/**
 * Spread these attributes on the website's EXISTING CTA element,
 * retaining its original classes, text, animations, and styling.
 *
 * Example:
 *   <button type="button" {...calBookingAttributes} className="existing-cta-classes">
 *     Existing button label
 *   </button>
 *
 * Make sure the CTA does not also navigate away or open another popup.
 */
export const calBookingAttributes = {
    "data-cal-namespace": "30min",
    "data-cal-link": "sancin-audio/30min",
    "data-cal-config": JSON.stringify({
        theme: "light",
        layout: "month_view",
        useSlotsViewOnSmallScreen: "true",
    }),
} as const;
