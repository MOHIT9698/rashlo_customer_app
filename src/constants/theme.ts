export const Colors = {
    primary: '#F4511E', // vivid orange-red (text, icons, borders)
    primaryDark: '#D84315',
    primaryTint: '#FFF0E8', // light orange fill for selected cards, icon circles and info banners
    secondary: '#2E7D32', // fresh green accent
    secondaryTint: '#E8F5E9',

    background: '#F8FAFC',
    surface: '#FFFFFF',
    primaryShadow:"#E3FFFA",

    textPrimary: '#1a2e5a',
    textSecondary: '#848f9f',
    textLink: "#159BBF",
    success: '#4CAF50',
    warning: '#FFB300',
    warningDark: '#B45309', // text/icons on warning banners
    warningTint: '#FEF3C7',
    error: '#E53935',

    border: '#E5E7EB',
};

export const typography = {
    regular: "NunitoSans_400Regular",
    medium: "NunitoSans_500Medium",
    semibold: "NunitoSans_600SemiBold",
    bold: "NunitoSans_700Bold",
    extraBold: "NunitoSans_800ExtraBold",
};

/** Brand gradients: orange flowing into red. Use with <GradientFill />. */
export const Gradients = {
    brand: ['#FF9500', '#FF5A1F', '#F0302B'] as const,
    soft: ['#FFF4E5', '#FFE6DF'] as const,
};
