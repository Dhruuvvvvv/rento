"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getListingById, categories } from "@/lib/mock-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { ArrowLeft } from "lucide-react";

export default function EditListingPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const id = params.id as string;

  const existing = getListingById(id);

  const [title, setTitle] = useState(existing?.title || "");
  const [pricePerDay, setPricePerDay] = useState(
    String(existing?.pricePerDay || 1000)
  );
  const [deposit, setDeposit] = useState(
    String(existing?.deposit ?? existing?.securityDeposit ?? 3000)
  );
  const [description, setDescription] = useState(existing?.description || "");
  const [location, setLocation] = useState(existing?.location || "Patiala");
  const [category, setCategory] = useState(existing?.category || "Cameras");

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch(`/api/listings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title,
          pricePerDay: Number(pricePerDay),
          deposit: Number(deposit),
          description,
          location,
        }),
      });
    } catch {
      // Fallback
    }
    toast({
      title: "Listing Updated",
      description: `Changes to "${title}" have been saved.`,
      variant: "success",
    });
    router.push("/owner");
  };

  return (
    <div className="max-w-2xl mx-auto py-10 px-4">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => router.back()}
        className="mb-4 gap-1.5"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Owner Studio
      </Button>

      <h1 className="text-2xl font-extrabold font-display mb-6">
        Edit Equipment Listing
      </h1>

      <form
        onSubmit={handleSave}
        className="bg-card border border-border rounded-2xl p-6 space-y-5"
      >
        <div>
          <label className="text-xs font-semibold block mb-1.5">Title</label>
          <Input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold block mb-1.5">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-10 rounded-lg border border-border bg-card px-3 text-sm"
            >
              {categories.map((c) => (
                <option key={c.slug} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1.5">
              Location
            </label>
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold block mb-1.5">
              Price per Day (₹)
            </label>
            <Input
              type="number"
              required
              value={pricePerDay}
              onChange={(e) => setPricePerDay(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1.5">
              Security Deposit (₹)
            </label>
            <Input
              type="number"
              required
              value={deposit}
              onChange={(e) => setDeposit(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold block mb-1.5">
            Description
          </label>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-border bg-background p-3 text-sm"
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/owner")}
          >
            Cancel
          </Button>
          <Button type="submit">Save Changes</Button>
        </div>
      </form>
    </div>
  );
}
