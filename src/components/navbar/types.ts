export interface NavbarProps {
    /** Dashboard sesuai role kalau user sudah login — null saat guest. */
    dashboardHref?: string | null;
}

export interface JenjangItem {
    id: string;
    labelKey: 'levelTK' | 'levelSD' | 'levelSMP' | 'levelSMA';
    href: string;
}

export interface ProgramCategory {
    titleKey: 'primaryLevel' | 'secondaryLevel' | 'servicesLevel';
    items: {
        labelKey:
            | 'kindergarten'
            | 'elementaryLow'
            | 'elementaryHigh'
            | 'calistungMath'
            | 'juniorHigh'
            | 'seniorHigh'
            | 'schoolExamPrep'
            | 'utbkPrep'
            | 'homeworkHelp'
            | 'printedModules'
            | 'periodicTryouts'
            | 'consultRemedial';
        href: string;
    }[];
}

// Label diambil dari kamus chrome.nav (id/en), bukan teks hardcode.
export const PROGRAM_CATEGORIES: ProgramCategory[] = [
    {
        titleKey: 'primaryLevel',
        items: [
            {
                labelKey: 'kindergarten',
                href: '/classes?jenjang=TK',
            },
            {
                labelKey: 'elementaryLow',
                href: '/classes?jenjang=SD&tingkat=Kelas+1',
            },
            {
                labelKey: 'elementaryHigh',
                href: '/classes?jenjang=SD&tingkat=Kelas+4',
            },
            {
                labelKey: 'calistungMath',
                href: '/classes?jenjang=SD',
            },
        ],
    },
    {
        titleKey: 'secondaryLevel',
        items: [
            {
                labelKey: 'juniorHigh',
                href: '/classes?jenjang=SMP',
            },
            {
                labelKey: 'seniorHigh',
                href: '/classes?jenjang=SMA',
            },
            {
                labelKey: 'schoolExamPrep',
                href: '/classes?jenjang=SMP',
            },
            {
                labelKey: 'utbkPrep',
                href: '/classes?jenjang=SMA',
            },
        ],
    },
    {
        titleKey: 'servicesLevel',
        items: [
            {
                labelKey: 'homeworkHelp',
                href: '/classes',
            },
            {
                labelKey: 'printedModules',
                href: '/classes',
            },
            {
                labelKey: 'periodicTryouts',
                href: '/classes',
            },
            {
                labelKey: 'consultRemedial',
                href: '/classes',
            },
        ],
    },
];
