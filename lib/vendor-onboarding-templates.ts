/**
 * Pre-defined templates for vendor onboarding
 * Auto-fills fields based on business type and service categories
 */

export interface ServiceTemplate {
  name: string;
  description: string;
  category: string;
  duration: number;
  price: number;
}

export interface BusinessTemplate {
  businessType: string;
  suggestedNames: string[];
  descriptionTemplate: string;
  amenities: string[];
  services: ServiceTemplate[];
}

// Business type templates
export const BUSINESS_TEMPLATES: Record<string, BusinessTemplate> = {
  Salon: {
    businessType: "Salon",
    suggestedNames: [
      "Glamour Salon",
      "Style Studio",
      "Beauty Haven",
      "Chic Salon",
      "Elegance Hair Studio",
    ],
    descriptionTemplate:
      "A premium salon offering expert hair care, styling, and beauty services. Our experienced stylists use top-quality products to give you the perfect look.",
    amenities: [
      "Air Conditioning",
      "WiFi",
      "Parking",
      "Credit Card Payment",
      "Refreshments",
      "Magazines",
      "Hair Wash Station",
    ],
    services: [
      {
        name: "Women's Haircut",
        description: "Professional haircut with styling",
        category: "Haircut",
        duration: 45,
        price: 500,
      },
      {
        name: "Men's Haircut",
        description: "Classic or modern haircut with styling",
        category: "Haircut",
        duration: 30,
        price: 300,
      },
      {
        name: "Hair Color",
        description: "Full hair coloring service",
        category: "Coloring",
        duration: 90,
        price: 1500,
      },
      {
        name: "Hair Highlights",
        description: "Partial or full highlights",
        category: "Coloring",
        duration: 120,
        price: 2000,
      },
      {
        name: "Hair Spa Treatment",
        description: "Deep conditioning and nourishment",
        category: "Treatment",
        duration: 60,
        price: 800,
      },
      {
        name: "Blow Dry & Styling",
        description: "Professional blow dry with styling",
        category: "Styling",
        duration: 30,
        price: 400,
      },
    ],
  },

  Spa: {
    businessType: "Spa",
    suggestedNames: [
      "Serenity Spa",
      "Tranquil Touch",
      "Bliss Spa & Wellness",
      "Zen Spa Retreat",
      "Harmony Spa",
    ],
    descriptionTemplate:
      "A luxurious spa offering rejuvenating treatments and therapies. Experience ultimate relaxation with our expert therapists in a serene environment.",
    amenities: [
      "Air Conditioning",
      "WiFi",
      "Parking",
      "Lockers",
      "Steam Room",
      "Sauna",
      "Relaxation Lounge",
      "Refreshments",
    ],
    services: [
      {
        name: "Swedish Massage",
        description: "Relaxing full body massage",
        category: "Massage",
        duration: 60,
        price: 1500,
      },
      {
        name: "Deep Tissue Massage",
        description: "Therapeutic massage for muscle tension",
        category: "Massage",
        duration: 60,
        price: 1800,
      },
      {
        name: "Aromatherapy Massage",
        description: "Massage with essential oils",
        category: "Massage",
        duration: 75,
        price: 2000,
      },
      {
        name: "Hot Stone Massage",
        description: "Massage with heated stones",
        category: "Massage",
        duration: 90,
        price: 2500,
      },
      {
        name: "Facial Treatment",
        description: "Deep cleansing and rejuvenating facial",
        category: "Facial",
        duration: 60,
        price: 1200,
      },
      {
        name: "Body Scrub",
        description: "Exfoliating full body treatment",
        category: "Body Treatment",
        duration: 45,
        price: 1000,
      },
    ],
  },

  "Wellness Center": {
    businessType: "Wellness Center",
    suggestedNames: [
      "Vitality Wellness",
      "Holistic Health Center",
      "WellBeing Hub",
      "Mindful Wellness",
      "Balance Wellness Center",
    ],
    descriptionTemplate:
      "A comprehensive wellness center offering holistic health services. Our certified practitioners help you achieve physical, mental, and emotional well-being.",
    amenities: [
      "Air Conditioning",
      "WiFi",
      "Parking",
      "Consultation Rooms",
      "Yoga Studio",
      "Meditation Room",
      "Herbal Tea Bar",
      "Changing Rooms",
    ],
    services: [
      {
        name: "Yoga Session",
        description: "Group or private yoga class",
        category: "Yoga",
        duration: 60,
        price: 500,
      },
      {
        name: "Meditation Class",
        description: "Guided meditation session",
        category: "Meditation",
        duration: 45,
        price: 400,
      },
      {
        name: "Nutrition Consultation",
        description: "Personalized diet planning",
        category: "Consultation",
        duration: 45,
        price: 800,
      },
      {
        name: "Physiotherapy",
        description: "Physical therapy session",
        category: "Therapy",
        duration: 60,
        price: 1000,
      },
      {
        name: "Acupuncture",
        description: "Traditional acupuncture treatment",
        category: "Alternative Medicine",
        duration: 45,
        price: 1200,
      },
      {
        name: "Wellness Package",
        description: "Comprehensive wellness checkup",
        category: "Package",
        duration: 120,
        price: 3000,
      },
    ],
  },

  "Beauty Studio": {
    businessType: "Beauty Studio",
    suggestedNames: [
      "Radiance Beauty",
      "Glow Beauty Studio",
      "Beauty Bliss",
      "Allure Beauty Bar",
      "Pretty & Polished",
    ],
    descriptionTemplate:
      "A modern beauty studio specializing in makeup, skincare, and beauty treatments. Our experts help you look and feel your best for any occasion.",
    amenities: [
      "Air Conditioning",
      "WiFi",
      "Parking",
      "Makeup Stations",
      "Product Display",
      "Waiting Area",
      "Refreshments",
    ],
    services: [
      {
        name: "Bridal Makeup",
        description: "Complete bridal makeup package",
        category: "Makeup",
        duration: 120,
        price: 5000,
      },
      {
        name: "Party Makeup",
        description: "Glamorous makeup for events",
        category: "Makeup",
        duration: 60,
        price: 2000,
      },
      {
        name: "Facial Clean-up",
        description: "Basic facial cleansing",
        category: "Facial",
        duration: 30,
        price: 500,
      },
      {
        name: "Threading",
        description: "Eyebrow and facial threading",
        category: "Threading",
        duration: 15,
        price: 200,
      },
      {
        name: "Waxing",
        description: "Full body or partial waxing",
        category: "Waxing",
        duration: 60,
        price: 800,
      },
      {
        name: "Eyelash Extensions",
        description: "Semi-permanent lash extensions",
        category: "Lashes",
        duration: 90,
        price: 1500,
      },
    ],
  },

  "Massage Parlor": {
    businessType: "Massage Parlor",
    suggestedNames: [
      "Healing Hands",
      "Soothing Touch",
      "Relax & Restore",
      "Pure Relaxation",
      "Therapeutic Touch",
    ],
    descriptionTemplate:
      "A professional massage parlor offering therapeutic and relaxation massages. Our certified massage therapists provide personalized treatments for your needs.",
    amenities: [
      "Air Conditioning",
      "Parking",
      "Private Rooms",
      "Shower Facilities",
      "Relaxation Music",
      "Aromatherapy",
      "Hot Towels",
    ],
    services: [
      {
        name: "Thai Massage",
        description: "Traditional Thai stretching massage",
        category: "Massage",
        duration: 90,
        price: 2000,
      },
      {
        name: "Sports Massage",
        description: "Targeted massage for athletes",
        category: "Massage",
        duration: 60,
        price: 1500,
      },
      {
        name: "Couples Massage",
        description: "Side-by-side massage for couples",
        category: "Massage",
        duration: 60,
        price: 3000,
      },
      {
        name: "Head & Shoulder Massage",
        description: "Focused upper body massage",
        category: "Massage",
        duration: 30,
        price: 600,
      },
      {
        name: "Foot Reflexology",
        description: "Therapeutic foot massage",
        category: "Reflexology",
        duration: 45,
        price: 800,
      },
      {
        name: "Full Body Massage",
        description: "Complete body relaxation massage",
        category: "Massage",
        duration: 90,
        price: 2500,
      },
    ],
  },

  "Hair Studio": {
    businessType: "Hair Studio",
    suggestedNames: [
      "Tresses Hair Studio",
      "Mane Attraction",
      "Hair Artistry",
      "The Cutting Edge",
      "Strand Studio",
    ],
    descriptionTemplate:
      "A specialized hair studio focusing on cutting-edge hairstyling and treatments. Our expert stylists create beautiful, personalized looks.",
    amenities: [
      "Air Conditioning",
      "WiFi",
      "Parking",
      "Premium Products",
      "Styling Chairs",
      "Wash Stations",
      "Magazines",
    ],
    services: [
      {
        name: "Balayage",
        description: "Hand-painted hair highlights",
        category: "Coloring",
        duration: 150,
        price: 3500,
      },
      {
        name: "Keratin Treatment",
        description: "Hair smoothing treatment",
        category: "Treatment",
        duration: 180,
        price: 4000,
      },
      {
        name: "Hair Extension",
        description: "Premium hair extension service",
        category: "Extensions",
        duration: 120,
        price: 5000,
      },
      {
        name: "Scalp Treatment",
        description: "Deep scalp cleansing and massage",
        category: "Treatment",
        duration: 45,
        price: 800,
      },
      {
        name: "Updo Styling",
        description: "Elegant updo hairstyle",
        category: "Styling",
        duration: 60,
        price: 1200,
      },
      {
        name: "Hair Rebonding",
        description: "Permanent hair straightening",
        category: "Treatment",
        duration: 240,
        price: 6000,
      },
    ],
  },

  "Nail Salon": {
    businessType: "Nail Salon",
    suggestedNames: [
      "Polished Nails",
      "Nail Boutique",
      "Lacquer Lounge",
      "Nail Artistry",
      "The Nail Bar",
    ],
    descriptionTemplate:
      "A chic nail salon offering manicures, pedicures, and nail art. Experience luxury nail care with our skilled nail technicians.",
    amenities: [
      "Air Conditioning",
      "WiFi",
      "Pedicure Chairs",
      "Manicure Stations",
      "Sterilization Equipment",
      "Premium Polish Collection",
      "Nail Art Tools",
    ],
    services: [
      {
        name: "Classic Manicure",
        description: "Basic manicure with polish",
        category: "Manicure",
        duration: 30,
        price: 400,
      },
      {
        name: "Gel Manicure",
        description: "Long-lasting gel polish manicure",
        category: "Manicure",
        duration: 45,
        price: 800,
      },
      {
        name: "Classic Pedicure",
        description: "Basic pedicure with polish",
        category: "Pedicure",
        duration: 45,
        price: 600,
      },
      {
        name: "Spa Pedicure",
        description: "Luxurious pedicure with massage",
        category: "Pedicure",
        duration: 60,
        price: 1000,
      },
      {
        name: "Nail Art",
        description: "Custom nail designs",
        category: "Nail Art",
        duration: 60,
        price: 1200,
      },
      {
        name: "Acrylic Nails",
        description: "Full set of acrylic nails",
        category: "Extensions",
        duration: 90,
        price: 1500,
      },
    ],
  },

  Barbershop: {
    businessType: "Barbershop",
    suggestedNames: [
      "The Gentlemen's Cut",
      "Classic Barbers",
      "Sharp Cuts",
      "Modern Barbershop",
      "Blade & Brush",
    ],
    descriptionTemplate:
      "A traditional barbershop offering classic and modern men's grooming services. Expert barbers providing quality cuts in a comfortable atmosphere.",
    amenities: [
      "Air Conditioning",
      "WiFi",
      "Parking",
      "Barber Chairs",
      "Shaving Stations",
      "Grooming Products",
      "Waiting Area",
    ],
    services: [
      {
        name: "Classic Haircut",
        description: "Traditional men's haircut",
        category: "Haircut",
        duration: 30,
        price: 300,
      },
      {
        name: "Beard Trim & Shape",
        description: "Professional beard grooming",
        category: "Beard Care",
        duration: 20,
        price: 200,
      },
      {
        name: "Hot Towel Shave",
        description: "Traditional straight razor shave",
        category: "Shaving",
        duration: 30,
        price: 400,
      },
      {
        name: "Hair & Beard Combo",
        description: "Haircut with beard styling",
        category: "Combo",
        duration: 45,
        price: 450,
      },
      {
        name: "Kids Haircut",
        description: "Haircut for children",
        category: "Haircut",
        duration: 20,
        price: 200,
      },
      {
        name: "Hair Color for Men",
        description: "Men's hair coloring service",
        category: "Coloring",
        duration: 45,
        price: 800,
      },
    ],
  },

  "Makeup Studio": {
    businessType: "Makeup Studio",
    suggestedNames: [
      "Glam Squad",
      "Makeup Magic",
      "Beauty Canvas",
      "Artistry Makeup Studio",
      "Face Art Studio",
    ],
    descriptionTemplate:
      "A professional makeup studio specializing in bridal, party, and special occasion makeup. Our makeup artists create stunning looks for every event.",
    amenities: [
      "Air Conditioning",
      "WiFi",
      "Parking",
      "Professional Lighting",
      "Makeup Stations",
      "Premium Products",
      "Trial Room",
    ],
    services: [
      {
        name: "HD Bridal Makeup",
        description: "High-definition bridal makeup",
        category: "Bridal",
        duration: 150,
        price: 8000,
      },
      {
        name: "Engagement Makeup",
        description: "Makeup for engagement ceremony",
        category: "Bridal",
        duration: 90,
        price: 4000,
      },
      {
        name: "Cocktail Makeup",
        description: "Glamorous party makeup",
        category: "Party",
        duration: 60,
        price: 2500,
      },
      {
        name: "Airbrush Makeup",
        description: "Professional airbrush application",
        category: "Makeup",
        duration: 90,
        price: 3500,
      },
      {
        name: "Makeup Trial",
        description: "Pre-event makeup trial",
        category: "Trial",
        duration: 60,
        price: 1500,
      },
      {
        name: "Saree Draping",
        description: "Professional saree draping service",
        category: "Styling",
        duration: 30,
        price: 500,
      },
    ],
  },

  "Skin Care Clinic": {
    businessType: "Skin Care Clinic",
    suggestedNames: [
      "DermaGlow Clinic",
      "Skin Renewal Center",
      "Radiant Skin Clinic",
      "Clear Skin Studio",
      "Derma Care Clinic",
    ],
    descriptionTemplate:
      "A professional skin care clinic offering advanced dermatological treatments. Our certified dermatologists provide personalized solutions for all skin concerns.",
    amenities: [
      "Air Conditioning",
      "WiFi",
      "Parking",
      "Treatment Rooms",
      "Advanced Equipment",
      "Consultation Room",
      "Pharmacy",
      "Waiting Lounge",
    ],
    services: [
      {
        name: "Skin Consultation",
        description: "Professional skin analysis",
        category: "Consultation",
        duration: 30,
        price: 500,
      },
      {
        name: "Chemical Peel",
        description: "Exfoliating skin treatment",
        category: "Treatment",
        duration: 45,
        price: 2000,
      },
      {
        name: "Laser Hair Removal",
        description: "Permanent hair reduction",
        category: "Laser Treatment",
        duration: 30,
        price: 1500,
      },
      {
        name: "Anti-Aging Treatment",
        description: "Wrinkle reduction therapy",
        category: "Anti-Aging",
        duration: 60,
        price: 3000,
      },
      {
        name: "Acne Treatment",
        description: "Specialized acne therapy",
        category: "Treatment",
        duration: 45,
        price: 1200,
      },
      {
        name: "Microdermabrasion",
        description: "Skin resurfacing treatment",
        category: "Treatment",
        duration: 60,
        price: 2500,
      },
    ],
  },
};

// Service category templates (for custom business types)
export const SERVICE_CATEGORIES: Record<
  string,
  Omit<ServiceTemplate, "category">[]
> = {
  Massage: [
    {
      name: "Swedish Massage",
      description: "Relaxing full body massage with smooth, flowing strokes",
      duration: 60,
      price: 1500,
    },
    {
      name: "Deep Tissue Massage",
      description: "Intense massage targeting deep muscle layers",
      duration: 60,
      price: 1800,
    },
    {
      name: "Hot Stone Massage",
      description: "Massage therapy with heated smooth stones",
      duration: 90,
      price: 2500,
    },
  ],
  Haircut: [
    {
      name: "Women's Haircut",
      description: "Professional cut and style",
      duration: 45,
      price: 500,
    },
    {
      name: "Men's Haircut",
      description: "Classic or modern cut",
      duration: 30,
      price: 300,
    },
    {
      name: "Kids Haircut",
      description: "Haircut for children",
      duration: 20,
      price: 200,
    },
  ],
  Coloring: [
    {
      name: "Full Hair Color",
      description: "Complete hair coloring service",
      duration: 90,
      price: 1500,
    },
    {
      name: "Highlights",
      description: "Partial or full highlights",
      duration: 120,
      price: 2000,
    },
    {
      name: "Balayage",
      description: "Hand-painted highlights",
      duration: 150,
      price: 3500,
    },
  ],
  Facial: [
    {
      name: "Classic Facial",
      description: "Deep cleansing facial treatment",
      duration: 60,
      price: 1000,
    },
    {
      name: "Anti-Aging Facial",
      description: "Rejuvenating facial for mature skin",
      duration: 75,
      price: 1500,
    },
    {
      name: "Acne Facial",
      description: "Specialized treatment for acne-prone skin",
      duration: 60,
      price: 1200,
    },
  ],
  Manicure: [
    {
      name: "Classic Manicure",
      description: "Basic nail care with polish",
      duration: 30,
      price: 400,
    },
    {
      name: "Gel Manicure",
      description: "Long-lasting gel polish",
      duration: 45,
      price: 800,
    },
    {
      name: "French Manicure",
      description: "Classic French tip style",
      duration: 40,
      price: 600,
    },
  ],
  Pedicure: [
    {
      name: "Classic Pedicure",
      description: "Basic foot care with polish",
      duration: 45,
      price: 600,
    },
    {
      name: "Spa Pedicure",
      description: "Luxurious pedicure with massage",
      duration: 60,
      price: 1000,
    },
    {
      name: "Express Pedicure",
      description: "Quick foot care service",
      duration: 30,
      price: 400,
    },
  ],
  Makeup: [
    {
      name: "Bridal Makeup",
      description: "Complete bridal makeup package",
      duration: 120,
      price: 5000,
    },
    {
      name: "Party Makeup",
      description: "Glamorous event makeup",
      duration: 60,
      price: 2000,
    },
    {
      name: "Natural Makeup",
      description: "Subtle everyday makeup",
      duration: 45,
      price: 1000,
    },
  ],
  Waxing: [
    {
      name: "Full Body Waxing",
      description: "Complete body hair removal",
      duration: 90,
      price: 1500,
    },
    {
      name: "Arms & Legs Waxing",
      description: "Hair removal for arms and legs",
      duration: 60,
      price: 800,
    },
    {
      name: "Facial Waxing",
      description: "Upper lip and face waxing",
      duration: 15,
      price: 200,
    },
  ],
};

// Helper function to get template by business type
export function getBusinessTemplate(
  businessType: string,
): BusinessTemplate | null {
  return BUSINESS_TEMPLATES[businessType] || null;
}

// Helper function to get suggested services by category
export function getServicesByCategory(
  category: string,
): Omit<ServiceTemplate, "category">[] {
  return SERVICE_CATEGORIES[category] || [];
}

// Helper function to get all available service categories
export function getServiceCategories(): string[] {
  return Object.keys(SERVICE_CATEGORIES);
}
