import axios from "axios";
import { t } from "../i18n";

const api = axios.create({
    baseURL: process.env.REACT_APP_API_URL
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

// Expired or invalid token: clear the session and send the user back to sign in.
api.interceptors.response.use(
    (response) => response,
    (error) => {
        const isAuthCall = ["/user", "/user/login"].includes(error.config?.url);
        if (error.response?.status === 401 && !isAuthCall) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            window.location.assign("/signin");
        }
        return Promise.reject(error);
    }
);

// Human readable message for any API error.
// Server messages are in English and translated here (t() keeps unknown ones as they are).
export const apiErrorMessage = (error, fallback = t("Something went wrong. Please try again.")) => {
    if (!error.response) {
        return t("Can't reach the server. Check your connection and try again.");
    }
    const message = error.response.data?.message;
    return message ? t(message) : fallback;
};

export default api;
