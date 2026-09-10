"use client";

import { useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { categories } from "@/lib/mock-data";
import Link from "next/link";
import { X, CheckCircle2 } from "lucide-react";

const listingSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters"),
  category: z.string().min(1, "Category is required"),
  description: z.string().min(20, "Description must be at least 20 characters"),
  condition: z.string().min(1, "Condition is required"),
  price: z.number().positive("Price must be greater than 0"),
  deposit: z.number().positive("Deposit must be greater than 0"),
  location: z.string().min(1, "Location is required"),
  city: z.string().min(1, "City is required"),
  images: z.array(z.string()).min(1, "At least one image is required")
});

export default function CreateListing() {
  const [formData, setFormData] = useState({
    title: "",
    category: "",
    description: "",
    condition: "NEW",
    price: "",
    deposit: "",
    location: "",
    city: "Chandigarh",
    images: [] as string[]
  });
  
  const [imageUrl, setImageUrl] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);

  const handleAddImage = () => {
    if (imageUrl) {
      setFormData(prev => ({ ...prev, images: [...prev.images, imageUrl] }));
      setImageUrl("");
    }
  };

  const handleRemoveImage = (index: number) => {
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      listingSchema.parse({
        ...formData,
        price: Number(formData.price),
        deposit: Number(formData.deposit)
      });
      setErrors({});
      setSuccess(true);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        error.issues.forEach((err: z.ZodIssue) => {
          if (err.path[0]) newErrors[err.path[0].toString()] = err.message;
        });
        setErrors(newErrors);
      }
    }
  };

  if (success) {
    return (
      <div className="container mx-auto py-12 px-4 max-w-xl text-center">
        <div className="bg-success/10 text-success p-6 rounded-xl flex flex-col items-center gap-4 mb-6">
          <CheckCircle2 className="w-12 h-12" />
          <h2 className="text-2xl font-bold">Listing published successfully!</h2>
        </div>
        <Link href="/owner">
          <Button className="w-full">Return to Dashboard</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-2xl">
      <h1 className="text-3xl font-bold mb-8">List New Item</h1>
      
      <form onSubmit={handleSubmit} className="space-y-8 bg-card p-6 rounded-xl border">
        {/* Item Details */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold border-b pb-2">Item Details</h2>
          
          <div>
            <label className="block text-sm font-medium mb-1">Title</label>
            <input 
              type="text" 
              className="w-full border rounded-md p-2 bg-background"
              value={formData.title}
              onChange={e => setFormData({...formData, title: e.target.value})}
            />
            {errors.title && <p className="text-destructive text-sm mt-1">{errors.title}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Category</label>
              <select 
                className="w-full border rounded-md p-2 bg-background"
                value={formData.category}
                onChange={e => setFormData({...formData, category: e.target.value})}
              >
                <option value="">Select...</option>
                {categories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
              {errors.category && <p className="text-destructive text-sm mt-1">{errors.category}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Condition</label>
              <select 
                className="w-full border rounded-md p-2 bg-background"
                value={formData.condition}
                onChange={e => setFormData({...formData, condition: e.target.value})}
              >
                <option value="NEW">New</option>
                <option value="LIKE_NEW">Like New</option>
                <option value="GOOD">Good</option>
                <option value="FAIR">Fair</option>
              </select>
              {errors.condition && <p className="text-destructive text-sm mt-1">{errors.condition}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea 
              className="w-full border rounded-md p-2 bg-background h-24"
              value={formData.description}
              onChange={e => setFormData({...formData, description: e.target.value})}
            />
            {errors.description && <p className="text-destructive text-sm mt-1">{errors.description}</p>}
          </div>
        </section>

        {/* Pricing */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold border-b pb-2">Pricing</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Price per day</label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-muted-foreground">₹</span>
                <input 
                  type="number" 
                  className="w-full border rounded-md p-2 pl-8 bg-background"
                  value={formData.price}
                  onChange={e => setFormData({...formData, price: e.target.value})}
                />
              </div>
              {errors.price && <p className="text-destructive text-sm mt-1">{errors.price}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Security Deposit</label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-muted-foreground">₹</span>
                <input 
                  type="number" 
                  className="w-full border rounded-md p-2 pl-8 bg-background"
                  value={formData.deposit}
                  onChange={e => setFormData({...formData, deposit: e.target.value})}
                />
              </div>
              {errors.deposit && <p className="text-destructive text-sm mt-1">{errors.deposit}</p>}
            </div>
          </div>
        </section>

        {/* Location */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold border-b pb-2">Location</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Exact Location</label>
              <input 
                type="text" 
                className="w-full border rounded-md p-2 bg-background"
                value={formData.location}
                onChange={e => setFormData({...formData, location: e.target.value})}
              />
              {errors.location && <p className="text-destructive text-sm mt-1">{errors.location}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">City</label>
              <select 
                className="w-full border rounded-md p-2 bg-background"
                value={formData.city}
                onChange={e => setFormData({...formData, city: e.target.value})}
              >
                <option value="Patiala">Patiala</option>
                <option value="Chandigarh">Chandigarh</option>
                <option value="Mohali">Mohali</option>
                <option value="Delhi">Delhi</option>
                <option value="Amritsar">Amritsar</option>
              </select>
              {errors.city && <p className="text-destructive text-sm mt-1">{errors.city}</p>}
            </div>
          </div>
        </section>

        {/* Images */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold border-b pb-2">Images</h2>
          <div className="flex gap-2">
            <input 
              type="url" 
              placeholder="Paste image URL"
              className="flex-1 border rounded-md p-2 bg-background"
              value={imageUrl}
              onChange={e => setImageUrl(e.target.value)}
            />
            <Button type="button" onClick={handleAddImage} variant="secondary">Add</Button>
          </div>
          {errors.images && <p className="text-destructive text-sm mt-1">{errors.images}</p>}
          
          {formData.images.length > 0 && (
            <ul className="space-y-2 mt-4">
              {formData.images.map((url, i) => (
                <li key={i} className="flex items-center justify-between bg-muted p-2 rounded text-sm">
                  <span className="truncate flex-1 mr-4">{url}</span>
                  <button type="button" onClick={() => handleRemoveImage(i)} className="text-destructive hover:text-destructive/80">
                    <X className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <Button type="submit" className="w-full bg-primary hover:bg-primary/90 text-white font-medium">
          Publish Listing
        </Button>
      </form>
    </div>
  );
}
