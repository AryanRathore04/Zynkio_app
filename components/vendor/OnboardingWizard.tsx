"use client";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CheckCircle,
  Store,
  Image as ImageIcon,
  Briefcase,
  Users,
  ArrowRight,
  ArrowLeft,
  Upload,
  X,
  Sparkles,
  Wand2,
  RotateCcw,
  Pencil,
} from "lucide-react";
import { getErrorMessage } from "@/lib/client-error-helpers";
import { useAuth } from "@/hooks/useAuth";
import {
  getBusinessTemplate,
  getServicesByCategory,
  getServiceCategories,
  BUSINESS_TEMPLATES,
} from "@/lib/vendor-onboarding-templates";
import { useToast } from "@/hooks/use-toast";
import { LocationPicker } from "@/components/LocationPicker";

interface OnboardingWizardProps {
  userId: string;
  userEmail: string;
  onComplete: () => void;
}

interface ProfileFormData {
  businessName: string;
  businessType: string;
  customBusinessType: string;
  businessAddress: string;
  area: string; // NEW: Area/Locality field
  city: string;
  state: string;
  zipCode: string;
  country: string;
  phone: string;
  description: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
}

interface ServiceFormData {
  name: string;
  description: string;
  category: string;
  duration: number;
  price: number;
}

export function OnboardingWizard({
  userId,
  userEmail,
  onComplete,
}: OnboardingWizardProps) {
  const { refreshToken } = useAuth();
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedNameIndex, setSelectedNameIndex] = useState(0);
  const [editingServiceIndex, setEditingServiceIndex] = useState<number | null>(
    null,
  );

  // Predefined business types
  const businessTypes = [
    "Salon",
    "Spa",
    "Wellness Center",
    "Beauty Studio",
    "Massage Parlor",
    "Hair Studio",
    "Nail Salon",
    "Barbershop",
    "Makeup Studio",
    "Skin Care Clinic",
    "Other",
  ];

  // Form data
  const [profileData, setProfileData] = useState<ProfileFormData>({
    businessName: "",
    businessType: "",
    customBusinessType: "",
    businessAddress: "",
    area: "", // NEW: Initialize area field
    city: "",
    state: "",
    zipCode: "",
    country: "",
    phone: "",
    description: "",
    coordinates: undefined,
  });

  const [services, setServices] = useState<ServiceFormData[]>([]);
  const [currentService, setCurrentService] = useState<ServiceFormData>({
    name: "",
    description: "",
    category: "",
    duration: 30,
    price: 0,
  });

  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [isLoadingExistingData, setIsLoadingExistingData] = useState(true);

  // Load existing vendor data on mount
  useEffect(() => {
    const loadExistingData = async () => {
      try {
        console.warn("[Onboarding] Loading existing vendor data...");

        const token = localStorage.getItem("accessToken");
        if (!token) {
          console.warn("[Onboarding] No auth token found");
          setIsLoadingExistingData(false);
          return;
        }

        let hasExistingData = false;

        // Fetch vendor profile (response is vendor object directly, not wrapped)
        const profileResponse = await fetch(
          `/api/vendor/profile?vendorId=${userId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        if (profileResponse.ok) {
          const vendor = await profileResponse.json();
          console.warn("[Onboarding] Loaded existing profile:", {
            businessName: vendor.businessName,
            imageCount: vendor.images?.length || 0,
          });

          // Populate profile data if it exists
          if (vendor.businessName) {
            setProfileData({
              businessName: vendor.businessName || "",
              businessType: vendor.businessType || "",
              customBusinessType: vendor.customBusinessType || "",
              businessAddress: vendor.businessAddress?.street || "",
              area: vendor.businessAddress?.area || "", // NEW: Load area field
              city: vendor.businessAddress?.city || "",
              state: vendor.businessAddress?.state || "",
              zipCode: vendor.businessAddress?.zipCode || "",
              country: vendor.businessAddress?.country || "",
              phone: vendor.phone || "",
              description: vendor.description || "",
              coordinates: vendor.businessAddress?.coordinates || undefined,
            });
            hasExistingData = true;
          }

          // CRITICAL: Populate images if they exist (fixes refresh bug)
          if (vendor.images && vendor.images.length > 0) {
            setUploadedImages(vendor.images);
            console.warn(
              `[Onboarding] Loaded ${vendor.images.length} existing images from backend`,
            );
            hasExistingData = true;
          } else {
            console.warn("[Onboarding] No existing images found");
            setUploadedImages([]);
          }
        } else {
          console.warn(
            "⚠️ [ONBOARDING] Failed to load profile:",
            profileResponse.status,
          );
        }

        // Fetch services
        const servicesResponse = await fetch("/api/vendor/services", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (servicesResponse.ok) {
          const servicesResult = await servicesResponse.json();
          if (
            servicesResult.success &&
            servicesResult.services &&
            servicesResult.services.length > 0
          ) {
            // Map backend services to form format
            const loadedServices = servicesResult.services.map(
              (service: any) => ({
                name: service.name || "",
                description: service.description || "",
                category: service.category || "",
                duration: service.duration || 30,
                price: service.price || 0,
              }),
            );

            setServices(loadedServices);
            console.warn(
              `[Onboarding] Loaded ${loadedServices.length} existing services`,
            );
            hasExistingData = true;
          }
        }

        // Show toast notification if existing data was found
        if (hasExistingData) {
          toast({
            title: "Previous Progress Loaded! 🔄",
            description:
              "We've restored your previous onboarding progress. You can continue where you left off or make changes.",
          });
        }
      } catch (error) {
        console.error("🔴 [ONBOARDING] Error loading existing data:", error);
      } finally {
        setIsLoadingExistingData(false);
      }
    };

    loadExistingData();
  }, [toast]);

  // Auto-fill effect when business type changes
  useEffect(() => {
    if (profileData.businessType && profileData.businessType !== "Other") {
      const template = getBusinessTemplate(profileData.businessType);
      if (template) {
        setShowSuggestions(true);
      }
    } else {
      setShowSuggestions(false);
    }
  }, [profileData.businessType]);

  // Auto-fill business profile based on template
  const handleAutoFillProfile = () => {
    const template = getBusinessTemplate(profileData.businessType);
    if (!template) return;

    setProfileData({
      ...profileData,
      businessName: template.suggestedNames[selectedNameIndex],
      description: template.descriptionTemplate,
    });

    toast({
      title: "Profile Auto-Filled! ✨",
      description: "You can still edit any field to customize it.",
    });
  };

  // Auto-fill services based on business type
  const handleAutoFillServices = () => {
    const template = getBusinessTemplate(profileData.businessType);
    if (!template || !template.services) return;

    setServices(template.services);

    toast({
      title: `${template.services.length} Services Added! 🎉`,
      description: "You can edit, remove, or add more services.",
    });
  };

  // Cycle through suggested business names
  const handleCycleName = () => {
    const template = getBusinessTemplate(profileData.businessType);
    if (!template) return;

    const nextIndex = (selectedNameIndex + 1) % template.suggestedNames.length;
    setSelectedNameIndex(nextIndex);
    setProfileData({
      ...profileData,
      businessName: template.suggestedNames[nextIndex],
    });
  };

  // Auto-fill current service based on category selection
  const handleCategoryChange = (category: string) => {
    const suggestions = getServicesByCategory(category);

    setCurrentService({
      ...currentService,
      category,
    });

    // If suggestions available, show a toast
    if (suggestions.length > 0) {
      toast({
        title: "Service Templates Available! 💡",
        description: `Click "Use Template" to auto-fill from ${suggestions.length} suggestions.`,
      });
    }
  };

  // Use service template
  const handleUseServiceTemplate = (index: number = 0) => {
    const suggestions = getServicesByCategory(currentService.category);
    if (suggestions.length === 0) return;

    const template = suggestions[index];
    setCurrentService({
      name: template.name,
      description: template.description,
      category: currentService.category,
      duration: template.duration,
      price: template.price,
    });

    toast({
      title: "Service Auto-Filled! ✨",
      description: "Feel free to customize the details.",
    });
  };

  const steps = [
    {
      title: "Welcome!",
      subtitle: "Let's set up your business on Zynkio",
      icon: Sparkles,
    },
    {
      title: "Business Profile",
      subtitle: "Tell us about your business",
      icon: Store,
    },
    {
      title: "Add Services",
      subtitle: "What services do you offer?",
      icon: Briefcase,
    },
    {
      title: "Upload Images",
      subtitle: "Showcase your business",
      icon: ImageIcon,
    },
    {
      title: "All Set!",
      subtitle: "Your store is ready",
      icon: CheckCircle,
    },
  ];

  // Helper function to make authenticated requests with automatic token refresh
  const authenticatedFetch = async (
    url: string,
    options: RequestInit = {},
  ): Promise<Response> => {
    // Check if body is FormData - if so, don't set Content-Type header (let browser set it with boundary)
    const isFormData = options.body instanceof FormData;

    const headers: HeadersInit = {
      ...options.headers,
      Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
    };

    // Remove Content-Type if FormData to let browser set it with proper boundary
    if (isFormData && headers instanceof Headers) {
      headers.delete("Content-Type");
    } else if (
      isFormData &&
      typeof headers === "object" &&
      !Array.isArray(headers)
    ) {
      delete (headers as Record<string, string>)["Content-Type"];
    }

    // First attempt with current token
    let response = await fetch(url, {
      ...options,
      headers,
    });

    // If unauthorized, try refreshing token and retry
    if (response.status === 401) {
      try {
        await refreshToken();

        const retryHeaders: HeadersInit = {
          ...options.headers,
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        };

        // Remove Content-Type again for retry if FormData
        if (isFormData && retryHeaders instanceof Headers) {
          retryHeaders.delete("Content-Type");
        } else if (
          isFormData &&
          typeof retryHeaders === "object" &&
          !Array.isArray(retryHeaders)
        ) {
          delete (retryHeaders as Record<string, string>)["Content-Type"];
        }

        // Retry with new token
        response = await fetch(url, {
          ...options,
          headers: retryHeaders,
        });
      } catch (refreshError) {
        console.error("Token refresh failed:", refreshError);
        throw new Error("Session expired. Please sign in again.");
      }
    }

    return response;
  };

  const handleProfileSubmit = async () => {
    try {
      setIsSubmitting(true);

      const updateData = {
        businessName: profileData.businessName,
        // Use custom business type if "Other" is selected, otherwise use the selected type
        businessType:
          profileData.businessType === "Other"
            ? profileData.customBusinessType
            : profileData.businessType,
        businessAddress: {
          street: profileData.businessAddress,
          area: profileData.area, // NEW: Include area field
          city: profileData.city,
          state: profileData.state,
          zipCode: profileData.zipCode,
          country: profileData.country || undefined,
          coordinates: profileData.coordinates || undefined,
        },
        // NOTE: phone is intentionally excluded — it was verified at the gate and
        // must not be overwritten by the onboarding form.
        description: profileData.description,
      };

      const response = await authenticatedFetch("/api/vendor/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updateData),
      });

      if (!response.ok) {
        throw new Error("Failed to update profile");
      }

      setCurrentStep(2);
    } catch (error) {
      console.error("Error updating profile:", error);
      alert(`Failed to update profile: ${getErrorMessage(error)}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddService = () => {
    if (
      !currentService.name ||
      !currentService.category ||
      currentService.price <= 0
    ) {
      alert("Please fill in all service details");
      return;
    }

    setServices([...services, currentService]);
    setCurrentService({
      name: "",
      description: "",
      category: "",
      duration: 30,
      price: 0,
    });
  };

  const handleRemoveService = (index: number) => {
    setServices(services.filter((_, i) => i !== index));
  };

  const handleEditService = (index: number) => {
    const serviceToEdit = services[index];
    setCurrentService(serviceToEdit);
    setEditingServiceIndex(index);

    toast({
      title: "Editing Service",
      description:
        "Update the fields below and click 'Update Service' to save changes.",
    });
  };

  const handleUpdateService = () => {
    if (editingServiceIndex === null) return;

    if (!currentService.name || !currentService.category) {
      toast({
        title: "Error",
        description: "Please fill in service name and category",
        variant: "destructive",
      });
      return;
    }

    const updatedServices = [...services];
    updatedServices[editingServiceIndex] = currentService;
    setServices(updatedServices);

    // Reset form
    setCurrentService({
      name: "",
      description: "",
      category: "",
      duration: 30,
      price: 0,
    });
    setEditingServiceIndex(null);

    toast({
      title: "Service Updated! ✓",
      description: "Your service has been updated successfully.",
    });
  };

  const handleCancelEdit = () => {
    setCurrentService({
      name: "",
      description: "",
      category: "",
      duration: 30,
      price: 0,
    });
    setEditingServiceIndex(null);

    toast({
      title: "Edit Cancelled",
      description: "Changes discarded.",
    });
  };

  const handleServicesSubmit = async () => {
    if (services.length === 0) {
      alert("Please add at least one service");
      return;
    }

    try {
      setIsSubmitting(true);

      // Create all services
      for (const service of services) {
        const response = await authenticatedFetch("/api/vendor/services", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...service,
            vendorId: userId,
            active: true,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(
            errorData.error || `Failed to create service: ${service.name}`,
          );
        }
      }

      setCurrentStep(3);
    } catch (error) {
      console.error("Error creating services:", error);
      alert(`Failed to create services: ${getErrorMessage(error)}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper function to compress images
  const compressImage = (
    file: File,
    maxWidth: number = 800,
    maxHeight: number = 800,
    quality: number = 0.5,
  ): Promise<File> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement("canvas");
          let width = img.width;
          let height = img.height;

          // Calculate new dimensions
          if (width > height) {
            if (width > maxWidth) {
              height = height * (maxWidth / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = width * (maxHeight / height);
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(img, 0, 0, width, height);

          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error("Failed to compress image"));
                return;
              }
              const compressedFile = new File([blob], file.name, {
                type: "image/jpeg",
                lastModified: Date.now(),
              });
              console.warn(
                `[Onboarding] Compressed ${file.name}: ${file.size} -> ${
                  compressedFile.size
                } (${((compressedFile.size / file.size) * 100).toFixed(1)}%)`,
              );
              resolve(compressedFile);
            },
            "image/jpeg",
            quality,
          );
        };
        img.onerror = () => reject(new Error("Failed to load image"));
      };
      reader.onerror = () => reject(new Error("Failed to read file"));
    });
  };

  const handleImageUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    try {
      const files = event.target.files;
      if (!files || files.length === 0) return;

      // CRITICAL: Check total image limit (existing + new)
      const MAX_TOTAL_IMAGES = 6;
      const MAX_IMAGES_PER_UPLOAD = 3;
      const currentImageCount = uploadedImages.length;
      const remainingSlots = MAX_TOTAL_IMAGES - currentImageCount;

      console.warn("[Onboarding] IMAGE UPLOAD - Current state:", {
        existing: currentImageCount,
        newFiles: files.length,
        maxTotal: MAX_TOTAL_IMAGES,
        remaining: remainingSlots,
      });

      // Check if we have space for new uploads
      if (remainingSlots <= 0) {
        alert(
          `You already have ${currentImageCount} images (maximum ${MAX_TOTAL_IMAGES}). Please delete some existing images before uploading new ones.`,
        );
        event.target.value = "";
        return;
      }

      // Check if upload would exceed limit
      if (files.length > remainingSlots) {
        alert(
          `You can only upload ${remainingSlots} more image(s). You currently have ${currentImageCount}/${MAX_TOTAL_IMAGES} images.`,
        );
        event.target.value = "";
        return;
      }

      // Limit number of images per upload batch
      if (files.length > MAX_IMAGES_PER_UPLOAD) {
        alert(
          `Please upload a maximum of ${MAX_IMAGES_PER_UPLOAD} images at a time.`,
        );
        event.target.value = "";
        return;
      }

      console.warn("[Onboarding] IMAGE UPLOAD - Validation passed, starting upload...", {
        fileCount: files.length,
      });
      setUploadingImages(true);

      const formData = new FormData();

      // Compress and add each file
      for (let i = 0; i < files.length; i++) {
        console.warn(`[Onboarding] Processing file ${i + 1}:`, {
          name: files[i].name,
          originalSize: files[i].size,
          type: files[i].type,
        });

        try {
          // Compress image before uploading
          const compressedFile = await compressImage(files[i]);
          formData.append("images", compressedFile);
        } catch (compressionError) {
          console.error(
            `Failed to compress ${files[i].name}:`,
            compressionError,
          );
          // If compression fails, use original file
          formData.append("images", files[i]);
        }
      }

      console.warn("[Onboarding] Sending request to /api/vendor/images...");
      const response = await authenticatedFetch("/api/vendor/images", {
        method: "POST",
        body: formData,
      });

      console.warn("[Onboarding] Response received:", {
        status: response.status,
        statusText: response.statusText,
        ok: response.ok,
      });

      if (!response.ok) {
        // Parse error response carefully
        let errorMessage = "Failed to upload images";
        try {
          const errorData = await response.json();
          console.error("Upload failed:", errorData);

          // Backend returns { success: false, error: "message" }
          if (errorData.error) {
            errorMessage = errorData.error;
          } else if (errorData.message) {
            errorMessage = errorData.message;
          }
        } catch (parseError) {
          console.error("Failed to parse error response:", parseError);
          errorMessage = `Upload failed: ${response.statusText} (${response.status})`;
        }

        throw new Error(errorMessage);
      }

      const data = await response.json();
      console.warn("[Onboarding] Upload successful:", {
        imageCount: data.images?.length,
        success: data.success,
        totalImages: data.images?.length,
      });

      if (!data.success) {
        throw new Error(data.error || "Upload was not successful");
      }

      // CRITICAL: Update state with backend's authoritative image list
      const newImageCount = data.images?.length || 0;
      setUploadedImages(data.images || []);
      console.warn(
        `[Onboarding] State updated: ${newImageCount} total images`,
      );

      event.target.value = "";

      // Show success message with count
      const uploadedCount = newImageCount - uploadedImages.length;
      alert(
        `Successfully uploaded ${uploadedCount} image(s)! Total: ${newImageCount}/6`,
      );
    } catch (error) {
      console.error("Error uploading images:", error);
      alert(`Failed to upload images: ${getErrorMessage(error)}`);
    } finally {
      setUploadingImages(false);
    }
  };

  const handleDeleteImage = async (imageUrl: string) => {
    try {
      const response = await authenticatedFetch("/api/vendor/images", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ imageUrl }),
      });

      if (!response.ok) {
        throw new Error("Failed to delete image");
      }

      const data = await response.json();
      setUploadedImages(data.images || []);
    } catch (error) {
      console.error("Error deleting image:", error);
      alert(`Failed to delete image: ${getErrorMessage(error)}`);
    }
  };

  const handleClearAllImages = async () => {
    if (
      !confirm(
        "Are you sure you want to delete all images? This action cannot be undone.",
      )
    ) {
      return;
    }

    try {
      const response = await authenticatedFetch("/api/vendor/images", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ clearAll: true }),
      });

      if (!response.ok) {
        throw new Error("Failed to clear images");
      }

      const data = await response.json();
      setUploadedImages(data.images || []);
      alert("All images cleared successfully!");
    } catch (error) {
      console.error("Error clearing images:", error);
      alert(`Failed to clear images: ${getErrorMessage(error)}`);
    }
  };

  const handleComplete = async () => {
    try {
      setIsCompleting(true);
      await onComplete();
    } catch (error) {
      console.error("Error completing onboarding:", error);
      toast({
        title: "Error",
        description: "Failed to complete onboarding. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsCompleting(false);
    }
  };

  const CurrentIcon = steps[currentStep].icon;

  // Show loading screen while fetching existing data
  if (isLoadingExistingData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">
        <div className="text-center space-y-4">
          <div className="relative w-16 h-16 mx-auto">
            <div className="absolute inset-0 rounded-full border-4 border-blue-600/20"></div>
            <div className="absolute inset-0 rounded-full border-4 border-blue-600 border-t-transparent animate-spin"></div>
          </div>
          <div>
            <p className="text-lg font-semibold text-gray-900">
              Loading Your Data...
            </p>
            <p className="text-sm text-gray-600 mt-1">
              Checking for existing onboarding progress
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-start sm:items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-4xl">
        {/* Progress Bar */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            {steps.map((step, index) => (
              <div
                key={index}
                className={`flex items-center ${
                  index < steps.length - 1 ? "flex-1" : ""
                }`}
              >
                <div
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center border-2 transition-all shrink-0 ${
                    index <= currentStep
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "bg-white border-gray-300 text-gray-400"
                  }`}
                >
                  {index < currentStep ? (
                    <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5" />
                  ) : (
                    <span className="text-xs sm:text-sm font-semibold">{index + 1}</span>
                  )}
                </div>
                {index < steps.length - 1 && (
                  <div
                    className={`h-1 flex-1 mx-1 sm:mx-2 rounded transition-all ${
                      index < currentStep ? "bg-blue-600" : "bg-gray-200"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
          {/* Step label below bar */}
          <p className="text-center text-xs sm:text-sm text-gray-500 font-medium">
            Step {currentStep + 1} of {steps.length} — {steps[currentStep].title}
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-2xl shadow-xl p-4 sm:p-6 md:p-8">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 bg-blue-100 rounded-full mb-3">
              <CurrentIcon className="h-6 w-6 sm:h-8 sm:w-8 text-blue-600" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1">
              {steps[currentStep].title}
            </h2>
            <p className="text-sm sm:text-base text-gray-600">{steps[currentStep].subtitle}</p>
          </div>

          {/* Step Content */}
          <div className="mb-5 sm:mb-8">
            {/* Existing Data Notification - Show on all steps except welcome */}
            {currentStep > 0 &&
              (services.length > 0 ||
                profileData.businessName ||
                uploadedImages.length > 0) && (
                <div className="mb-4 sm:mb-6 bg-blue-50 border border-blue-200 rounded-lg p-3 sm:p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0">
                      <div className="h-7 w-7 sm:h-8 sm:w-8 bg-blue-100 rounded-full flex items-center justify-center">
                        <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600" />
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-blue-900 mb-1">
                            Continuing Your Setup
                          </h4>
                          <p className="text-sm text-blue-700">
                            We've loaded your previous progress:
                            {profileData.businessName && (
                              <span className="block">✓ Business profile</span>
                            )}
                            {services.length > 0 && (
                              <span className="block">
                                ✓ {services.length} service(s)
                              </span>
                            )}
                            {uploadedImages.length > 0 && (
                              <span className="block">
                                ✓ {uploadedImages.length} image(s)
                              </span>
                            )}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (
                              confirm(
                                "Are you sure you want to clear all progress and start fresh? This will remove all your profile data, services, and images from the backend.",
                              )
                            ) {
                              // Clear local state
                              setProfileData({
                                businessName: "",
                                businessType: "",
                                customBusinessType: "",
                                businessAddress: "",
                                area: "", // NEW: Reset area field
                                city: "",
                                state: "",
                                zipCode: "",
                                country: "",
                                // Keep phone — it's verified and cannot be cleared
                                phone: profileData.phone,
                                description: "",
                                coordinates: undefined,
                              });
                              setServices([]);
                              setUploadedImages([]);
                              setCurrentStep(1);

                              toast({
                                title: "Starting Fresh! 🆕",
                                description:
                                  "All fields have been cleared. You can now start from scratch.",
                              });
                            }
                          }}
                          className="text-blue-600 hover:text-blue-800 hover:bg-blue-100 text-xs whitespace-nowrap"
                        >
                          Start Fresh
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

            {/* Step 0: Welcome */}
            {currentStep === 0 && (
              <div className="text-center space-y-6 py-8">
                <p className="text-lg text-gray-700">
                  Welcome to Zynkio! We're excited to help you grow your
                  business.
                </p>
                <p className="text-gray-600">
                  This quick setup will help you create your store profile, add
                  services, and start accepting bookings in just a few minutes.
                </p>
                <div className="grid grid-cols-3 gap-3 mt-6">
                  <div className="p-3 sm:p-4 bg-blue-50 rounded-lg text-center">
                    <Store className="h-6 w-6 sm:h-8 sm:w-8 text-blue-600 mx-auto mb-2" />
                    <p className="font-semibold text-gray-900 text-xs sm:text-sm">
                      Set Up Profile
                    </p>
                    <p className="text-xs text-gray-600 hidden sm:block">
                      Add your business details
                    </p>
                  </div>
                  <div className="p-3 sm:p-4 bg-purple-50 rounded-lg text-center">
                    <Briefcase className="h-6 w-6 sm:h-8 sm:w-8 text-purple-600 mx-auto mb-2" />
                    <p className="font-semibold text-gray-900 text-xs sm:text-sm">Add Services</p>
                    <p className="text-xs text-gray-600 hidden sm:block">List what you offer</p>
                  </div>
                  <div className="p-3 sm:p-4 bg-green-50 rounded-lg text-center">
                    <ImageIcon className="h-6 w-6 sm:h-8 sm:w-8 text-green-600 mx-auto mb-2" />
                    <p className="font-semibold text-gray-900 text-xs sm:text-sm">Upload Photos</p>
                    <p className="text-xs text-gray-600 hidden sm:block">
                      Showcase your business
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Step 1: Business Profile */}
            {currentStep === 1 && (
              <div className="space-y-6">
                {/* Auto-fill suggestion banner */}
                {showSuggestions && (
                  <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-lg p-3 sm:p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Wand2 className="h-5 w-5 text-purple-600 shrink-0" />
                          <h3 className="font-semibold text-purple-900 text-sm sm:text-base">
                            Smart Auto-Fill Available!
                          </h3>
                        </div>
                        <p className="text-xs sm:text-sm text-purple-700 mb-3">
                          We've prepared templates for{" "}
                          {profileData.businessType} businesses. Click below to
                          auto-fill your profile with suggested details.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <Button
                            type="button"
                            onClick={handleAutoFillProfile}
                            size="sm"
                            className="bg-purple-600 hover:bg-purple-700"
                          >
                            <Wand2 className="h-4 w-4 mr-2" />
                            Auto-Fill Profile
                          </Button>
                          <Button
                            type="button"
                            onClick={handleCycleName}
                            size="sm"
                            variant="outline"
                            className="border-purple-300 text-purple-700 hover:bg-purple-50"
                          >
                            <RotateCcw className="h-4 w-4 mr-2" />
                            Try Another Name
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="businessName">Business Name *</Label>
                    <Input
                      id="businessName"
                      value={profileData.businessName}
                      onChange={(e) =>
                        setProfileData({
                          ...profileData,
                          businessName: e.target.value,
                        })
                      }
                      placeholder="e.g., Serenity Spa"
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="businessType">Business Type *</Label>
                    <Select
                      value={profileData.businessType}
                      onValueChange={(value) => {
                        setProfileData({
                          ...profileData,
                          businessType: value,
                          // Clear custom input if switching away from "Other"
                          customBusinessType:
                            value !== "Other"
                              ? ""
                              : profileData.customBusinessType,
                        });
                        setSelectedNameIndex(0); // Reset name index
                      }}
                    >
                      <SelectTrigger id="businessType">
                        <SelectValue placeholder="Select business type" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.keys(BUSINESS_TEMPLATES).map((type) => (
                          <SelectItem key={type} value={type}>
                            {type}
                          </SelectItem>
                        ))}
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {profileData.businessType === "Other" && (
                    <div>
                      <Label htmlFor="customBusinessType">
                        Specify Business Type *
                      </Label>
                      <Input
                        id="customBusinessType"
                        placeholder="Enter your business type"
                        value={profileData.customBusinessType}
                        onChange={(e) =>
                          setProfileData({
                            ...profileData,
                            customBusinessType: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  )}
                </div>

                <LocationPicker
                  address={profileData.businessAddress}
                  area={profileData.area}
                  city={profileData.city}
                  state={profileData.state}
                  zipCode={profileData.zipCode}
                  country={profileData.country || ""}
                  coordinates={profileData.coordinates || null}
                  onAddressChange={(value) =>
                    setProfileData((prev) => ({ ...prev, businessAddress: value }))
                  }
                  onAreaChange={(value) =>
                    setProfileData((prev) => ({ ...prev, area: value }))
                  }
                  onCityChange={(value) =>
                    setProfileData((prev) => ({ ...prev, city: value }))
                  }
                  onStateChange={(value) =>
                    setProfileData((prev) => ({ ...prev, state: value }))
                  }
                  onZipCodeChange={(value) =>
                    setProfileData((prev) => ({ ...prev, zipCode: value }))
                  }
                  onCountryChange={(value) =>
                    setProfileData((prev) => ({ ...prev, country: value }))
                  }
                  onCoordinatesChange={(coords) =>
                    setProfileData((prev) => ({ ...prev, coordinates: coords }))
                  }
                />

                <div>
                  <Label htmlFor="phone">Phone Number</Label>
                  {/* Phone was verified at the gate — show read-only with badge */}
                  <div className="flex items-center gap-2 mt-1 px-3 py-2 rounded-md border border-border bg-muted/50 text-sm">
                    <span className="flex-1 text-foreground font-mono">
                      {profileData.phone || "—"}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                      ✓ Verified
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Phone number was verified during sign-up and cannot be changed here.
                  </p>
                </div>

                <div>
                  <Label htmlFor="description">Business Description</Label>
                  <Textarea
                    id="description"
                    value={profileData.description}
                    onChange={(e) =>
                      setProfileData({
                        ...profileData,
                        description: e.target.value,
                      })
                    }
                    placeholder="Tell customers about your business..."
                    rows={4}
                  />
                </div>
              </div>
            )}

            {/* Step 2: Add Services */}
            {currentStep === 2 && (
              <div className="space-y-4 sm:space-y-6">
                {/* Auto-fill all services banner */}
                {profileData.businessType &&
                  profileData.businessType !== "Other" &&
                  services.length === 0 && (
                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-3 sm:p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <Sparkles className="h-5 w-5 text-blue-600 shrink-0" />
                            <h3 className="font-semibold text-blue-900 text-sm sm:text-base">
                              Quick Start with Pre-loaded Services
                            </h3>
                          </div>
                          <p className="text-xs sm:text-sm text-blue-700 mb-3">
                            We've prepared a complete service list for{" "}
                            {profileData.businessType} businesses. Add them all
                            instantly and customize later!
                          </p>
                          <Button
                            type="button"
                            onClick={handleAutoFillServices}
                            size="sm"
                            className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto"
                          >
                            <Sparkles className="h-4 w-4 mr-2" />
                            Load All Services
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}

                {/* Added Services List */}
                {services.length > 0 && (
                  <div className="mb-6">
                    <h3 className="font-semibold text-gray-900 mb-3">
                      Your Services ({services.length})
                    </h3>
                    <div className="space-y-2">
                      {services.map((service, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 bg-green-50 border border-green-200 rounded-lg hover:bg-green-100 transition-colors"
                        >
                          <div className="flex-1">
                            <p className="font-semibold text-gray-900">
                              {service.name}
                            </p>
                            <p className="text-sm text-gray-600">
                              {service.category} • {service.duration} mins • ₹
                              {service.price}
                            </p>
                            {service.description && (
                              <p className="text-xs text-gray-500 mt-1 line-clamp-1">
                                {service.description}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleEditService(index)}
                              className="text-blue-600 hover:text-blue-700 hover:bg-blue-100 p-2 rounded-lg transition-colors"
                              title="Edit service"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleRemoveService(index)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-100 p-2 rounded-lg transition-colors"
                              title="Remove service"
                            >
                              <X className="h-5 w-5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Add/Edit Service Form */}
                <div
                  className={`border rounded-lg p-4 space-y-4 ${
                    editingServiceIndex !== null
                      ? "border-blue-300 bg-blue-50/30"
                      : "border-gray-200"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-gray-900">
                        {editingServiceIndex !== null
                          ? "Edit Service"
                          : "Add a Service"}
                      </h3>
                      {editingServiceIndex !== null && (
                        <p className="text-xs text-blue-600 mt-1">
                          Editing service #{editingServiceIndex + 1}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {editingServiceIndex !== null && (
                        <Button
                          type="button"
                          onClick={handleCancelEdit}
                          size="sm"
                          variant="outline"
                          className="border-gray-300 text-gray-700 hover:bg-gray-50"
                        >
                          <X className="h-4 w-4 mr-2" />
                          Cancel
                        </Button>
                      )}
                      {currentService.category &&
                        editingServiceIndex === null &&
                        getServicesByCategory(currentService.category).length >
                          0 && (
                          <Button
                            type="button"
                            onClick={() => handleUseServiceTemplate(0)}
                            size="sm"
                            variant="outline"
                            className="border-green-300 text-green-700 hover:bg-green-50"
                          >
                            <Wand2 className="h-4 w-4 mr-2" />
                            Use Template
                          </Button>
                        )}
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="serviceName">Service Name *</Label>
                      <Input
                        id="serviceName"
                        value={currentService.name}
                        onChange={(e) =>
                          setCurrentService({
                            ...currentService,
                            name: e.target.value,
                          })
                        }
                        placeholder="e.g., Swedish Massage"
                      />
                    </div>
                    <div>
                      <Label htmlFor="serviceCategory">Category *</Label>
                      <Select
                        value={currentService.category}
                        onValueChange={handleCategoryChange}
                      >
                        <SelectTrigger id="serviceCategory">
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                          {getServiceCategories().map((category) => (
                            <SelectItem key={category} value={category}>
                              {category}
                            </SelectItem>
                          ))}
                          <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      {currentService.category === "Other" && (
                        <Input
                          className="mt-2"
                          value={currentService.category}
                          onChange={(e) =>
                            setCurrentService({
                              ...currentService,
                              category: e.target.value,
                            })
                          }
                          placeholder="Enter custom category"
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="serviceDescription">Description</Label>
                    <Textarea
                      id="serviceDescription"
                      value={currentService.description}
                      onChange={(e) =>
                        setCurrentService({
                          ...currentService,
                          description: e.target.value,
                        })
                      }
                      placeholder="Describe your service..."
                      rows={2}
                    />
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="serviceDuration">
                        Duration (minutes) *
                      </Label>
                      <Input
                        id="serviceDuration"
                        type="number"
                        value={currentService.duration}
                        onChange={(e) =>
                          setCurrentService({
                            ...currentService,
                            duration: parseInt(e.target.value) || 30,
                          })
                        }
                        min="15"
                      />
                    </div>
                    <div>
                      <Label htmlFor="servicePrice">Price (₹) *</Label>
                      <Input
                        id="servicePrice"
                        type="number"
                        value={currentService.price}
                        onChange={(e) =>
                          setCurrentService({
                            ...currentService,
                            price: parseFloat(e.target.value) || 0,
                          })
                        }
                        min="0"
                      />
                    </div>
                  </div>

                  <Button
                    type="button"
                    onClick={
                      editingServiceIndex !== null
                        ? handleUpdateService
                        : handleAddService
                    }
                    variant={
                      editingServiceIndex !== null ? "default" : "outline"
                    }
                    className="w-full"
                  >
                    {editingServiceIndex !== null ? (
                      <>
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Update Service
                      </>
                    ) : (
                      <>
                        <ArrowRight className="h-4 w-4 mr-2" />
                        Add This Service
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Upload Images */}
            {currentStep === 3 && (
              <div className="space-y-4">
                {/* Image Count and Status */}
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-gray-900">
                        Gallery: {uploadedImages.length}/6 Images
                      </h3>
                      <p className="text-sm text-gray-600 mt-1">
                        {uploadedImages.length >= 6
                          ? "Maximum limit reached. Delete images to upload new ones."
                          : `You can upload ${
                              6 - uploadedImages.length
                            } more image(s)`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-32 bg-gray-200 rounded-full h-2.5">
                        <div
                          className={`h-2.5 rounded-full transition-all ${
                            uploadedImages.length >= 6
                              ? "bg-red-500"
                              : "bg-blue-600"
                          }`}
                          style={{
                            width: `${(uploadedImages.length / 6) * 100}%`,
                          }}
                        ></div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <label
                    htmlFor="wizard-image-upload"
                    className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg transition-colors w-full sm:w-auto ${
                      uploadingImages || uploadedImages.length >= 6
                        ? "bg-gray-400 cursor-not-allowed"
                        : "bg-blue-600 hover:bg-blue-700 cursor-pointer"
                    } text-white`}
                  >
                    <Upload className="h-5 w-5 shrink-0" />
                    {uploadingImages
                      ? "Processing..."
                      : uploadedImages.length >= 6
                      ? "Limit Reached"
                      : "Upload Images"}
                  </label>
                  <input
                    id="wizard-image-upload"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageUpload}
                    disabled={uploadingImages || uploadedImages.length >= 6}
                    className="hidden"
                  />
                  <span className="text-xs sm:text-sm text-gray-600 text-center sm:text-left">
                    {uploadedImages.length >= 6
                      ? "Maximum 6 images allowed"
                      : `Up to ${6 - uploadedImages.length} more (max 3 at a time)`}
                  </span>
                </div>

                {uploadingImages && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <p className="text-sm text-blue-800">
                      ⏳ Compressing and uploading images... This may take a
                      moment.
                    </p>
                  </div>
                )}

                {uploadedImages.length > 0 && (
                  <>
                    <div className="flex justify-between items-center bg-gray-50 p-3 rounded-lg">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {uploadedImages.length} / 6 Images Uploaded
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Click × on any image to delete it individually
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={handleClearAllImages}
                      >
                        <X className="h-4 w-4 mr-1" />
                        Clear All
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      {uploadedImages.map((imageUrl, index) => (
                        <div
                          key={index}
                          className="relative group aspect-square rounded-lg overflow-hidden border-2 border-gray-200 hover:border-blue-500 transition-colors"
                        >
                          <img
                            src={imageUrl}
                            alt={`Business ${index + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleDeleteImage(imageUrl)}
                            className="absolute top-2 right-2 bg-red-500 text-white p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {uploadedImages.length === 0 && (
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center">
                    <ImageIcon className="h-16 w-16 mx-auto text-gray-400 mb-4" />
                    <p className="text-gray-600 mb-2">No images uploaded yet</p>
                    <p className="text-sm text-gray-500">
                      Upload images to showcase your business (optional)
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Step 4: Complete */}
            {currentStep === 4 && (
              <div className="text-center space-y-6 py-8">
                <div className="inline-flex items-center justify-center w-20 h-20 bg-green-100 rounded-full mb-4">
                  <CheckCircle className="h-12 w-12 text-green-600" />
                </div>
                <h3 className="text-2xl font-bold text-gray-900">
                  Congratulations! 🎉
                </h3>
                <p className="text-lg text-gray-700">
                  Your store is now live on Zynkio
                </p>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mt-6">
                  <p className="text-gray-700 mb-4">
                    You've successfully set up:
                  </p>
                  <div className="space-y-2 text-left max-w-md mx-auto">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                      <span>Business Profile</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                      <span>{services.length} Service(s)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                      <span>{uploadedImages.length} Image(s)</span>
                    </div>
                  </div>
                </div>
                <p className="text-gray-600">
                  You can now start accepting bookings and manage your business
                  from your dashboard.
                </p>
              </div>
            )}
          </div>

          {/* Navigation Buttons */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-between sm:items-center gap-3 pt-5 border-t border-gray-200">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
              disabled={
                currentStep === 0 ||
                currentStep === 4 ||
                isSubmitting ||
                isCompleting
              }
              className="w-full sm:w-auto"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>

            <div className="flex gap-2 w-full sm:w-auto">
              {currentStep === 0 && (
                <Button className="w-full sm:w-auto" onClick={() => setCurrentStep(1)}>
                  Get Started
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              )}

              {currentStep === 1 && (
                <Button
                  className="w-full sm:w-auto"
                  onClick={handleProfileSubmit}
                  disabled={
                    !profileData.businessName ||
                    !profileData.businessType ||
                    (profileData.businessType === "Other" &&
                      !profileData.customBusinessType) ||
                    !profileData.city ||
                    isSubmitting
                  }
                >
                  {isSubmitting ? "Saving..." : "Continue"}
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              )}

              {currentStep === 2 && (
                <Button
                  className="w-full sm:w-auto"
                  onClick={handleServicesSubmit}
                  disabled={services.length === 0 || isSubmitting}
                >
                  {isSubmitting ? "Saving..." : "Continue"}
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              )}

              {currentStep === 3 && (
                <Button
                  onClick={handleComplete}
                  className="w-full sm:w-auto bg-green-600 hover:bg-green-700"
                  disabled={isCompleting}
                >
                  {isCompleting ? (
                    <>
                      <div className="h-4 w-4 mr-2 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Completing...
                    </>
                  ) : (
                    <>
                      Continue to Completion
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </>
                  )}
                </Button>
              )}

              {currentStep === 4 && (
                <Button
                  onClick={handleComplete}
                  className="w-full sm:w-auto bg-green-600 hover:bg-green-700"
                  disabled={isCompleting}
                >
                  {isCompleting ? (
                    <>
                      <div className="h-4 w-4 mr-2 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Completing...
                    </>
                  ) : (
                    <>
                      Go to Dashboard
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
