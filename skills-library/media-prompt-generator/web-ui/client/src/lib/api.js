// A simple wrapper for fetch to handle API errors globally
import { toast } from "@/components/ui/use-toast";

const API_BASE = '/api'; // Use relative path via Vite proxy

export const apiClient = {
  get: async (endpoint) => {
    try {
      const res = await fetch(`${API_BASE}${endpoint}`);
      if (!res.ok) throw new Error(`API Error: ${res.statusText}`);
      return await res.json();
    } catch (error) {
      console.error(`GET ${endpoint} failed:`, error);
      toast({
        variant: "destructive",
        title: "Connection Error",
        description: `Failed to fetch data from ${endpoint}. Is the server running?`,
      });
      throw error;
    }
  },

  post: async (endpoint, body) => {
    try {
      const isFormData = body instanceof FormData;
      
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: isFormData ? {} : { 'Content-Type': 'application/json' },
        body: isFormData ? body : JSON.stringify(body)
      });
      
      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`API Error ${res.status}: ${errorText || res.statusText}`);
      }
      
      return await res.json();
    } catch (error) {
      console.error(`POST ${endpoint} failed:`, error);
      toast({
        variant: "destructive",
        title: "Action Failed",
        description: error.message || "Something went wrong.",
      });
      throw error;
    }
  }
};
