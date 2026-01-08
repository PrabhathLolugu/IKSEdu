// scripts/seed_schools.js
import { supabase } from "../data/supabase-client.js";

async function seedSchools() {
  const schools = [
    {
      id: "SCH-MH-MUM-0001",
      name: "Vidya Mandir High School",
      location: "Mumbai, Maharashtra",
      district: "Mumbai",
      state: "Maharashtra",
    },
    {
      id: "SCH-KA-BLR-0001",
      name: "Saraswati Vidyalaya",
      location: "Bangalore, Karnataka",
      district: "Bangalore",
      state: "Karnataka",
    },
    {
      id: "SCH-TN-CHN-0001",
      name: "Gurukul International School",
      location: "Chennai, Tamil Nadu",
      district: "Chennai",
      state: "Tamil Nadu",
    },
    {
      id: "SCH-DL-DEL-0001",
      name: "Delhi Public School",
      location: "New Delhi, Delhi",
      district: "New Delhi",
      state: "Delhi",
    },
    {
      id: "SCH-GJ-AHM-0001",
      name: "Ahmedabad School of Excellence",
      location: "Ahmedabad, Gujarat",
      district: "Ahmedabad",
      state: "Gujarat",
    },
  ];

  for (const school of schools) {
    const { data, error } = await supabase
      .from("schools")
      .upsert([school], { onConflict: "id" });

    if (error) {
      console.error("Error seeding school:", school.name, error);
    } else {
      console.log("Seeded school:", school.name);
    }
  }

  console.log("Schools seeding complete.");
}

seedSchools().catch(console.error);
